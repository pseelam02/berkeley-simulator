/// <reference types="vite/client" />
/// <reference lib="dom" />
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NetworkClient } from '../src/net/NetworkClient';
import { useSession } from '../src/state/session';
import { createGameServer } from '../server/app';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol';

describe('mixed client/server deployments', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    useSession.setState(useSession.getInitialState(), true);
  });

  it('waits for capabilities and never sends a group link to a public-only server', async () => {
    const http = createServer();
    const io = new Server<ClientToServerEvents, ServerToClientEvents>(http);
    const client = new NetworkClient();
    const joins: Array<string | undefined> = [];
    io.on('connection', (socket) => {
      socket.on('join', (payload) => joins.push(payload.invite));
      socket.emit('presence', { online: 0 });
    });
    try {
      await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
      const address = http.address();
      if (!address || typeof address === 'string') throw Error('missing port');
      vi.stubEnv('VITE_SERVER_URL', 'http://127.0.0.1:' + address.port);
      vi.stubGlobal('history', { replaceState: vi.fn() });
      vi.stubGlobal('location', { pathname: '/', search: '' });
      useSession.setState({ invitation: 'private-link' });
      await client.enter('Guest', null);
      await vi.waitFor(() => expect(useSession.getState().inviteError).toBe(true));
      expect(joins).toEqual([]);
      client.joinPublic();
      await vi.waitFor(() => expect(joins).toEqual([undefined]));
    } finally {
      client.dispose();
      await io.close();
    }
  });

  it('joins the current server with an invitation when Enter precedes connection', async () => {
    const server = createGameServer();
    const client = new NetworkClient();
    let host: Socket<ServerToClientEvents, ClientToServerEvents> | undefined;
    try {
      const port = await server.listen(0, '127.0.0.1');
      vi.stubEnv('VITE_SERVER_URL', 'http://127.0.0.1:' + port);
      vi.stubGlobal('history', { replaceState: vi.fn() });
      vi.stubGlobal('location', { pathname: '/', search: '' });
      host = connect('http://127.0.0.1:' + port, { transports: ['websocket'], reconnection: false });
      const joined = await host.emitWithAck('join', { name: 'Host', s: [7.7, 3.6, -314.57, 0, 0] });
      if (!joined.ok) throw Error(joined.error);
      const link = await host.emitWithAck('party', { type: 'invite', seats: 1 });
      if (!link.ok || !link.invite) throw Error('missing invitation');
      useSession.setState({ invitation: link.invite });
      await client.enter('Guest', [7.7, 3.6, -314.57, 0, 0]);
      await vi.waitFor(() => expect(useSession.getState().joined).toBe(true));
      expect(useSession.getState().party?.members).toHaveLength(2);
      expect(useSession.getState().room).toBe(joined.config.room);
      expect(useSession.getState().invitation).toBeNull();
      expect(server.rooms.online).toBe(2);

      await host.emitWithAck('party', { type: 'pose' });
      await vi.waitFor(() => expect(useSession.getState().party?.photo).toBeDefined());
      const request = useSession.getState().party!.photo!.request;
      expect((await client.party({ type: 'accept', request })).ok).toBe(true);
      // Invitations and poses count toward the limit. Pending captures must
      // still be able to finish even if the host just waved several times.
      for (let i = 0; i < 6; i++) await host.emitWithAck('party', { type: 'wave' });
      expect((await host.emitWithAck('party', { type: 'wave' })).ok).toBe(false);
      const capture = { type: 'capture', request, eventId: 10 } as const;
      const ack = await host.emitWithAck('party', capture);
      expect(ack).toEqual({ ok: true, accepted: [joined.self.id, useSession.getState().selfId] });
      expect(await host.emitWithAck('party', capture)).toEqual(ack);
      expect((await host.emitWithAck('party', { ...capture, eventId: 11 })).ok).toBe(false);
      await vi.waitFor(() => expect(useSession.getState().party?.photo).toBeUndefined());
    } finally {
      client.dispose();
      host?.disconnect();
      await server.close();
    }
  });
});
