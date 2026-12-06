import compression from 'compression';
import express from 'express';
import { existsSync } from 'node:fs';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { Server, type Socket } from 'socket.io';
import { NET } from '../shared/constants';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol';
import { fallbackName, parseState, sanitizeChat, sanitizeName } from '../shared/sanitize';
import type { Room, ServerPlayer } from './Room';
import { RoomManager } from './RoomManager';

export interface GameServerOptions {
  /** Folder with the built client (dist/client). Omit or pass null to serve the API only. */
  staticDir?: string | null;
  /** Allowed browser origins when the client is hosted elsewhere. Same-origin needs nothing. */
  corsOrigin?: string | string[] | null;
  snapshotHz?: number;
  roomCapacity?: number;
  interestRadius?: number;
}

interface SocketData {
  player?: ServerPlayer;
  room?: Room;
}

type GameIo = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export interface GameServer {
  http: HttpServer;
  io: GameIo;
  rooms: RoomManager;
  listen(port: number, host?: string): Promise<number>;
  close(): Promise<void>;
}

export function createGameServer(options: GameServerOptions = {}): GameServer {
  const snapshotHz = options.snapshotHz ?? NET.snapshotHz;
  const interestRadius = options.interestRadius ?? NET.interestRadius;
  const rooms = new RoomManager(options.roomCapacity ?? NET.roomCapacity, interestRadius);
  const now = () => Math.round(performance.now());

  const app = express();
  app.disable('x-powered-by');
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, online: rooms.online, rooms: rooms.all().length, uptime: Math.round(process.uptime()) });
  });

  const staticDir = options.staticDir;
  if (staticDir && existsSync(path.join(staticDir, 'index.html'))) {
    // The client bundle is a few megabytes of JavaScript; gzip cuts it to about a third.
    app.use(compression());
    app.use(
      express.static(staticDir, {
        index: false,
        setHeaders(res, filePath) {
          // Vite fingerprints everything under /assets, so it can be cached forever.
          res.setHeader(
            'Cache-Control',
            filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
          );
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  const http = createServer(app);
  const io: GameIo = new Server(http, {
    cors: options.corsOrigin ? { origin: options.corsOrigin } : undefined,
    serveClient: false,
    maxHttpBufferSize: 16 * 1024,
    pingInterval: 10_000,
    pingTimeout: 8_000,
    perMessageDeflate: false,
  });

  const sockets = new Map<number, GameSocket>();
  const broadcastPresence = () => io.emit('presence', { online: rooms.online });

  function leave(socket: GameSocket): void {
    const { player, room } = socket.data;
    if (!player || !room) return;
    room.remove(player);
    sockets.delete(player.id);
    socket.leave(room.id);
    socket.data.player = undefined;
    socket.data.room = undefined;
    io.to(room.id).emit('player:leave', { id: player.id });
    rooms.prune();
    broadcastPresence();
  }

  io.on('connection', (socket) => {
    socket.emit('presence', { online: rooms.online });

    socket.on('join', (payload, ack) => {
      if (typeof ack !== 'function') return;
      try {
        leave(socket); // a socket that joins twice replaces its previous avatar
        const room = rooms.assign();
        const requested = sanitizeName(payload?.name) || fallbackName(Math.random() * 9000);
        const name = room.uniqueName(requested);
        const player = room.add(name, parseState(payload?.s), now());
        socket.data.player = player;
        socket.data.room = room;
        sockets.set(player.id, socket);
        socket.join(room.id);
        ack({
          ok: true,
          self: room.info(player),
          players: room.others(player),
          chat: room.chat.recent(),
          serverTime: now(),
          config: { snapshotHz, interestRadius, room: room.id },
        });
        socket.to(room.id).emit('player:join', room.info(player));
        broadcastPresence();
      } catch (err) {
        console.error('[server] join failed', err);
        ack({ ok: false, error: 'join-failed' });
      }
    });

    socket.on('state', (raw) => {
      const { player, room } = socket.data;
      if (!player || !room) return;
      const state = parseState(raw);
      if (state) room.updateState(player, state, now());
    });

    socket.on('chat', (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      const { player, room } = socket.data;
      if (!player || !room) return reply({ ok: false, error: 'not-joined' });
      const text = sanitizeChat(payload?.text);
      if (!text) return reply({ ok: false, error: 'empty' });
      if (!player.chatLimiter.allow(now())) return reply({ ok: false, error: 'rate-limited' });
      io.to(room.id).emit('chat', room.chat.add(player.id, player.name, text));
      reply({ ok: true });
    });

    socket.on('disconnect', () => leave(socket));
  });

  // Fixed-rate snapshot broadcast. Volatile: a late snapshot is worthless, so
  // it is dropped rather than queued if the connection is momentarily blocked.
  const ticker = setInterval(() => {
    const t = now();
    for (const room of rooms.all()) {
      if (room.size < 2) continue;
      for (const [recipient, snapshot] of room.tick(t)) {
        sockets.get(recipient.id)?.volatile.emit('snapshot', snapshot);
      }
    }
  }, 1000 / snapshotHz);
  ticker.unref();

  return {
    http,
    io,
    rooms,
    listen(port, host) {
      return new Promise((resolve, reject) => {
        http.once('error', reject);
        http.listen(port, host, () => {
          http.off('error', reject);
          resolve((http.address() as AddressInfo).port);
        });
      });
    },
    close() {
      clearInterval(ticker);
      return new Promise((resolve) => {
        io.close(() => resolve());
      });
    },
  };
}
