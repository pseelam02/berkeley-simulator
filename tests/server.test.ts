import { io as connect, type Socket } from 'socket.io-client';
import { Parties } from '../server/Parties';
import { Room } from '../server/Room';
import { WORLD } from '../shared/constants';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createGameServer, type GameServer } from '../server/app';
import { ANIM, CHAT, NET } from '../shared/constants';
import type {
  ChatAck,
  ChatMessage,
  ClientToServerEvents,
  JoinAck,
  PlayerInfo,
  Presence,
  ServerToClientEvents,
  Snapshot,
  StateTuple,
} from '../shared/protocol';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type Joined = Extract<JoinAck, { ok: true }>;

const clients: Client[] = [];

async function start(options: Parameters<typeof createGameServer>[0] = {}): Promise<{ server: GameServer; url: string }> {
  const server = createGameServer({ snapshotHz: 30, ...options });
  const port = await server.listen(0, '127.0.0.1');
  return { server, url: `http://127.0.0.1:${port}` };
}

function open(url: string): Promise<Client> {
  const socket: Client = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function join(socket: Client, name: string, s?: StateTuple): Promise<Joined> {
  return new Promise((resolve, reject) => {
    socket.emit('join', s ? { name, s } : { name }, (ack) => (ack.ok ? resolve(ack) : reject(new Error(ack.error))));
  });
}

function once<E extends keyof ServerToClientEvents>(socket: Client, event: E, timeoutMs = 2000): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for "${event}"`)), timeoutMs);
    (socket.once as (e: string, cb: (payload: unknown) => void) => void)(event, (payload) => {
      clearTimeout(timer);
      resolve(payload as Parameters<ServerToClientEvents[E]>[0]);
    });
  });
}

/** Resolves with the first snapshot that contains the given player id. */
function snapshotWith(socket: Client, id: number, timeoutMs = 2000): Promise<Snapshot> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('snapshot', handler);
      reject(new Error(`no snapshot containing player ${id}`));
    }, timeoutMs);
    const handler = (snapshot: Snapshot) => {
      if (snapshot.s.some((e) => e[0] === id)) {
        clearTimeout(timer);
        socket.off('snapshot', handler);
        resolve(snapshot);
      }
    };
    socket.on('snapshot', handler);
  });
}

const chat = (socket: Client, text: string) => new Promise<ChatAck>((resolve) => socket.emit('chat', { text }, resolve));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(() => {
  for (const c of clients.splice(0)) c.disconnect();
});

describe('walk together', () => {
  it('does not let a busy room block withdrawal or leaving and never captures a withdrawn avatar', async () => {
    const { server, url } = await start({ roomCapacity: 2 });
    const glade: StateTuple = [7.7, 3.6, -314.57, 0, ANIM.idle];
    try {
      const host = await open(url);
      const guest = await open(url);
      await join(host, 'Host', glade);
      const link = await host.emitWithAck('party', { type: 'invite', seats: 1 });
      if (!link.ok) throw Error(link.error);
      const seat = await guest.emitWithAck('join', { name: 'Guest', invite: link.invite, s: glade });
      if (!seat.ok) throw Error(seat.error);
      const invitation = once(guest, 'party');
      await host.emitWithAck('party', { type: 'pose' });
      const request = (await invitation)?.photo?.request;
      if (!request) throw Error('missing pose');
      expect((await guest.emitWithAck('party', { type: 'accept', request })).ok).toBe(true);
      for (let i = 0; i < 7; i++) await guest.emitWithAck('party', { type: 'wave' });
      expect((await guest.emitWithAck('party', { type: 'wave' })).ok).toBe(false);
      expect((await guest.emitWithAck('party', { type: 'cancel', request })).ok).toBe(true);
      expect((await host.emitWithAck('party', { type: 'capture', request })).ok).toBe(false);
      expect((await guest.emitWithAck('party', { type: 'leave' })).ok).toBe(true);
      expect((await (await open(url)).emitWithAck('join', { name: 'Stale', resume: seat.resume })).ok).toBe(false);
    } finally {
      await server.close();
    }
  });

  it('checks expiry and position on capture and consumes each request once', () => {
    const room = new Room('consent', 4);
    const glade: StateTuple = [7.7, 3.6, -314.57, 0, ANIM.idle];
    const host = room.add('Host', glade, 0);
    const guest = room.add('Guest', glade, 0);
    let request = '';
    const parties = new Parties((_, state) => {
      if (state?.photo) request = state.photo.request;
    });
    const link = parties.invite(room, host, 1, 0)!;
    parties.claim(parties.find(link.invite, undefined, 0)!, guest);
    const pose = (now: number) => {
      expect(parties.act(host, { type: 'pose' }, now)).toBe(true);
      expect(parties.act(guest, { type: 'accept', request }, now + 1)).toBe(true);
    };
    pose(5);
    expect(parties.capture(guest, request, 8)).toBeUndefined();
    expect(parties.capture(host, request, 45005)).toBeUndefined();
    pose(45006);
    guest.state = [0, 0, 0, 0, ANIM.idle];
    expect(parties.capture(host, request, 45008)).toBeUndefined();
    guest.state = glade;
    pose(45009);
    expect(parties.capture(host, request, 45011)).toEqual([host.id, guest.id]);
    expect(parties.capture(host, request, 45012)).toBeUndefined();
  });

  it('reserves the host seat through a half-open replacement without admitting a duplicate', async () => {
    const { server, url } = await start({ roomCapacity: 2 });
    try {
      const host = await open(url);
      const attempt = 'this-is-the-original-host-tab';
      const first = await host.emitWithAck('join', { name: 'Host', attempt });
      if (!first.ok) throw Error(first.error);
      const link = await host.emitWithAck('party', { type: 'invite', seats: 1 });
      if (!link.ok || !link.resume) throw Error('no seat');
      const refreshed = await open(url);
      const payload = { name: 'Host', attempt, resume: link.resume };
      expect((await refreshed.emitWithAck('join', { ...payload, attempt: 'not-the-original-tab' })).ok).toBe(false);
      expect(host.connected).toBe(true);
      const back = await refreshed.emitWithAck('join', payload);
      if (!back.ok) throw Error(back.error);
      expect(back.config.room).toBe(first.config.room);
      expect(server.rooms.online).toBe(1);
      expect(server.rooms.all()[0].reserved).toBe(1);
      const guest = await open(url);
      const joined = await guest.emitWithAck('join', { name: 'Friend', invite: link.invite });
      if (!joined.ok) throw Error(joined.error);
      expect(joined.players.map((p) => p.id)).toEqual([back.self.id]);
      expect(server.rooms.all()[0].reserved).toBe(0);
    } finally {
      await server.close();
    }
  });

  it('keeps reservations out of public assignment and consumes a link exactly three times', async () => {
    const { server, url } = await start({ roomCapacity: 4 });
    try {
      const host = await open(url);
      const first = await join(host, 'Host');
      const link = await host.emitWithAck('party', { type: 'invite', seats: 3, eventId: 42 });
      expect(await host.emitWithAck('party', { type: 'invite', seats: 3, eventId: 42 })).toEqual(link);
      if (!link.ok || !link.invite) throw Error('no invite');
      const stranger = await open(url);
      let leaks = 0;
      stranger.on('party', () => leaks++);
      expect((await join(stranger, 'Elsewhere')).config.room).not.toBe(first.config.room);
      for (let i = 0; i < 3; i++) {
        const guest = await open(url);
        const payload = { name: 'Pal' + i, invite: link.invite, attempt: 'one' };
        const ack = await guest.emitWithAck('join', payload);
        if (!ack.ok) throw Error(ack.error);
        expect(ack.config.room).toBe(first.config.room);
        const duplicate = await guest.emitWithAck('join', payload);
        expect(duplicate.ok && duplicate.self.id).toBe(ack.self.id);
        expect(ack.players).toHaveLength(i + 1);
      }
      const late = await open(url);
      expect(await late.emitWithAck('join', { name: 'Late', invite: link.invite })).toEqual({ ok: false, error: 'invitation-unavailable' });
      expect(leaks).toBe(0);
    } finally {
      await server.close();
    }
  });
  it('shares photo consent only with the group, permits withdrawal and holds a reconnect seat', async () => {
    const { server, url } = await start({ roomCapacity: 3 });
    const glade: StateTuple = [7.7, 3.6, -314.57, 0, ANIM.idle];
    try {
      const host = await open(url),
        guest = await open(url),
        observer = await open(url);
      const original = await join(host, 'Alpha', glade);
      await join(observer, 'Public');
      let leaks = 0;
      observer.on('party', () => leaks++);
      const link = await host.emitWithAck('party', { type: 'invite', seats: 1 });
      if (!link.ok) throw Error(link.error);
      const ack = await guest.emitWithAck('join', { name: 'Bravo', invite: link.invite, s: glade });
      if (!ack.ok || !ack.resume) throw Error('missing seat');
      const event = once(guest, 'party');
      await host.emitWithAck('party', { type: 'pose' });
      const photo = (await event)?.photo;
      if (!photo) throw Error('missing request');
      expect(photo.accepted).toEqual([original.self.id]);
      const request = photo.request;
      expect((await observer.emitWithAck('party', { type: 'accept', request })).ok).toBe(false);
      expect((await guest.emitWithAck('party', { type: 'accept', request: 'wrong' })).ok).toBe(false);
      for (const type of ['accept', 'accept', 'cancel'] as const) {
        const update = once(host, 'party');
        await guest.emitWithAck('party', { type, request });
        expect((await update)?.photo?.accepted.length).toBe(type === 'cancel' ? 1 : 2);
      }
      const left = once(host, 'player:leave');
      guest.disconnect();
      await left;
      const back = await open(url);
      const rejoin = await back.emitWithAck('join', { name: 'Bravo', resume: ack.resume, s: glade });
      expect(rejoin.ok && rejoin.config.room).toBe(original.config.room);
      expect((await (await open(url)).emitWithAck('join', { name: 'Copy', resume: ack.resume })).ok).toBe(false);
      const wave = once(back, 'wave');
      await host.emitWithAck('party', { type: 'wave' });
      expect(await wave).toBe(original.self.id);
      expect(leaks).toBe(0);
    } finally {
      await server.close();
    }
  });
  it('publishes changed map pins and holds without sending idle group ticks', () => {
    const room = new Room('pins', 3);
    const host = room.add('Host', null, 0);
    const guest = room.add('Guest', [5, 1, 5, 0, 0], 0);
    const holds: Array<number | undefined> = [];
    const parties = new Parties((id, state) => {
      if (id === host.id) holds.push(state?.away);
    });
    const link = parties.invite(room, host, 1, 0)!;
    parties.claim(parties.find(link.invite, undefined, 1)!, guest);
    holds.length = 0;
    for (let i = 1; i <= 60; i++) parties.tick(i * 1000);
    expect(holds).toEqual([]);
    guest.state[0] = 6;
    parties.tick(61000);
    parties.tick(62000);
    expect(holds).toEqual([0]);
    parties.leave(guest, 63000);
    room.remove(guest);
    parties.tick(64000);
    parties.tick(153000);
    expect(holds).toEqual([0, 1, 0]);
  });

  it('honors the exact end of the host hold between maintenance ticks', () => {
    const room = new Room('grace', 4);
    const parties = new Parties(() => {});
    const host = room.add('Host', null, 0);
    const link = parties.invite(room, host, 3, 0)!;
    parties.leave(host, 1000);
    room.remove(host);
    expect(room.reserved).toBe(4);
    expect(parties.find(link.invite, undefined, 90999)).toBeDefined();
    expect(parties.find(link.invite, undefined, 91000)).toBeUndefined();
    parties.tick(91001);
    expect(room.reserved).toBe(0);
  });

  it('expires stale invitations and offline holds without leaking capacity', () => {
    const room = new Room('clock', 4),
      parties = new Parties(() => {});
    const host = room.add('Host', null, 0);
    expect(parties.invite(room, host, 4, 0)).toBeUndefined();
    const old = parties.invite(room, host, 3, 0)!;
    const link = parties.invite(room, host, 2, 200)!;
    expect(room.reserved).toBe(2);
    expect(parties.find(old.invite, undefined, 250)).toBeUndefined();
    expect(parties.act(host, { type: 'pose' }, 250)).toBe(false);
    parties.tick(600201);
    expect(parties.find(link.invite, undefined, 600201)).toBeUndefined();
    expect(room.reserved).toBe(0);
    parties.leave(host, 600202);
    room.remove(host);
    expect(room.reserved).toBe(1);
    parties.tick(690203);
    expect(parties.find(undefined, link.resume, 690203)).toBeUndefined();
    expect(room.reserved).toBe(0);
  });
});

describe('game server', () => {
  let server: GameServer;
  let url: string;

  beforeAll(async () => {
    ({ server, url } = await start());
  });
  afterAll(async () => {
    await server.close();
  });

  it('reports presence to sockets that have not joined yet', async () => {
    // Listen before connecting: the server greets every socket with the current count.
    const lobby: Client = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
    clients.push(lobby);
    const first = await once(lobby, 'presence');
    expect(first.online).toBe(0);

    const player = await open(url);
    const changed = once(lobby, 'presence');
    await join(player, 'Oski');
    expect((await changed).online).toBe(1);
  });

  it('lets two players join the same world and see each other', async () => {
    const a = await open(url);
    const b = await open(url);
    const ackA = await join(a, 'Alice', [1, 0, 40, 3.14, 0]);
    expect(ackA.self.name).toBe('Alice');
    expect(ackA.players).toEqual([]);

    const announced = once(a, 'player:join');
    const ackB = await join(b, 'Bob');
    expect(ackB.players.map((p: PlayerInfo) => p.name)).toEqual(['Alice']);
    expect(ackB.players[0].s).toEqual([1, 0, 40, 3.14, 0]);
    expect(ackB.config.room).toBe(ackA.config.room);
    const info = await announced;
    expect(info.name).toBe('Bob');
    expect(info.id).toBe(ackB.self.id);
    expect(info.id).not.toBe(ackA.self.id);
  });

  it('cleans up usernames and makes duplicates unique', async () => {
    const a = await open(url);
    const b = await open(url);
    const c = await open(url);
    const d = await open(url);
    expect((await join(a, '  <b>Go   Bears!</b>  ')).self.name).toBe('bGo Bearsb');
    expect((await join(b, 'Zed')).self.name).toBe('Zed');
    expect((await join(c, 'zed')).self.name).toBe('zed 2');
    expect((await join(d, '')).self.name).toMatch(/^Bear\d{4}$/);
  });

  it('relays movement to other players but not back to the sender', async () => {
    const a = await open(url);
    const b = await open(url);
    const ackA = await join(a, 'Mover');
    await join(b, 'Watcher');

    let echoed = false;
    a.on('snapshot', (s) => {
      if (s.s.some((e) => e[0] === ackA.self.id)) echoed = true;
    });
    await wait(120); // let the join-time state flush
    const seen = snapshotWith(b, ackA.self.id);
    a.emit('state', [12.345, 0.5, -20.129, 1.23456, 2]);
    const snapshot = await seen;
    const entry = snapshot.s.find((e) => e[0] === ackA.self.id)!;
    expect(entry).toEqual([ackA.self.id, 12.35, 0.5, -20.13, 1.235, 2]);
    expect(typeof snapshot.t).toBe('number');
    await wait(100);
    expect(echoed).toBe(false);
  });

  it('stays quiet about idle players apart from periodic keyframes', async () => {
    const a = await open(url);
    const b = await open(url);
    const ackA = await join(a, 'Idle');
    await join(b, 'Observer');
    await wait(150);

    let count = 0;
    const handler = (s: Snapshot) => {
      if (s.s.some((e) => e[0] === ackA.self.id)) count++;
    };
    b.on('snapshot', handler);
    await wait(NET.keyframeMs * 0.6);
    expect(count).toBeLessThanOrEqual(1); // at 30 Hz an always-on stream would have sent ~18
    await wait(NET.keyframeMs * 0.9);
    b.off('snapshot', handler);
    expect(count).toBeGreaterThanOrEqual(1); // but a keyframe does arrive
  });

  it('ignores malformed movement and clamps positions to the world', async () => {
    const a = await open(url);
    const b = await open(url);
    const ackA = await join(a, 'Glitch', [0, 0, 0, 0, 0]);
    // Stand in the far corner, where the clamped position will land, so it is within interest range.
    await join(b, 'Witness', [WORLD.playable.maxX - 5, 0, WORLD.playable.minZ + 5, 0, 0]);
    await wait(120);

    const bad: unknown[] = [null, 'nope', [1, 2], [NaN, 0, 0, 0, 0], [1, 2, 3, Infinity, 0], { x: 1 }];
    for (const payload of bad) (a.emit as (event: string, payload: unknown) => void)('state', payload);
    const seen = snapshotWith(b, ackA.self.id);
    a.emit('state', [99999, 5000, -99999, 0, 7]);
    const entry = (await seen).s.find((e) => e[0] === ackA.self.id)!;
    expect(entry[1]).toBeLessThanOrEqual(WORLD.playable.maxX + 2);
    expect(entry[2]).toBeLessThanOrEqual(WORLD.maxY);
    expect(entry[3]).toBeGreaterThanOrEqual(WORLD.playable.minZ - 2);
    expect(entry[5]).toBe(4);
  });

  it('relays the bike animation state to other players', async () => {
    const a = await open(url);
    const b = await open(url);
    const ackA = await join(a, 'Rider', [0, 0, 0, 0, 0]);
    await join(b, 'Watcher', [3, 0, 3, 0, 0]);
    await wait(120);
    const seen = snapshotWith(b, ackA.self.id);
    a.emit('state', [1, 0, 1, 0, ANIM.bike]);
    const entry = (await seen).s.find((e) => e[0] === ackA.self.id)!;
    expect(entry[5]).toBe(ANIM.bike);
  });

  it('delivers chat to everyone, cleaned up, and rate limits it', async () => {
    const a = await open(url);
    const b = await open(url);
    const lobby = await open(url);
    const ackA = await join(a, 'Chatty');
    await join(b, 'Listener');

    let leaked = false;
    lobby.on('chat', () => (leaked = true));
    const atB = once(b, 'chat');
    const atA = once(a, 'chat');
    expect(await chat(a, '  hello   <i>world</i>\n\tGo Bears!  ')).toEqual({ ok: true });
    const message: ChatMessage = await atB;
    expect(message.text).toBe('hello <i>world</i> Go Bears!');
    expect(message.name).toBe('Chatty');
    expect(message.from).toBe(ackA.self.id);
    expect((await atA).id).toBe(message.id);

    expect(await chat(a, '   ')).toEqual({ ok: false, error: 'empty' });
    expect(await chat(lobby, 'not joined')).toEqual({ ok: false, error: 'not-joined' });

    const long = once(b, 'chat');
    await chat(a, 'x'.repeat(CHAT.maxLength + 50));
    expect((await long).text).toHaveLength(CHAT.maxLength);

    const results: ChatAck[] = [];
    for (let i = 0; i < CHAT.burst + 2; i++) results.push(await chat(a, `spam ${i}`));
    expect(results.some((r) => !r.ok && r.error === 'rate-limited')).toBe(true);
    expect(results.filter((r) => r.ok).length).toBeLessThanOrEqual(CHAT.burst);
    expect(leaked).toBe(false);
  });

  it('gives recent chat to players who join later', async () => {
    const a = await open(url);
    await join(a, 'Early');
    await chat(a, 'anyone here?');
    const b = await open(url);
    const ack = await join(b, 'Late');
    expect(ack.chat.some((m) => m.text === 'anyone here?' && m.name === 'Early')).toBe(true);
  });

  it('announces departures and updates the player count', async () => {
    const a = await open(url);
    const b = await open(url);
    const ackA = await join(a, 'Leaver');
    await join(b, 'Stayer');
    const left = once(b, 'player:leave');
    const presence = new Promise<Presence>((resolve) => {
      b.on('presence', (p) => {
        if (p.online === 1) resolve(p);
      });
    });
    a.disconnect();
    expect((await left).id).toBe(ackA.self.id);
    expect((await presence).online).toBe(1);
    expect(server.rooms.online).toBe(1);
  });
});

describe('rooms and interest management', () => {
  it('opens a second room when the first is full', async () => {
    const { server, url } = await start({ roomCapacity: 2 });
    try {
      const [a, b, c] = await Promise.all([open(url), open(url), open(url)]);
      const ackA = await join(a, 'One');
      const ackB = await join(b, 'Two');
      const ackC = await join(c, 'Three');
      expect(ackB.config.room).toBe(ackA.config.room);
      expect(ackC.config.room).not.toBe(ackA.config.room);
      expect(ackC.players).toEqual([]);
      expect(server.rooms.all().length).toBe(2);
      expect(server.rooms.online).toBe(3);
    } finally {
      for (const c of clients.splice(0)) c.disconnect();
      await server.close();
    }
  });

  it('only sends movement of players within the interest radius', async () => {
    const { server, url } = await start({ interestRadius: 50 });
    try {
      const [near, far, mover] = await Promise.all([open(url), open(url), open(url)]);
      await join(near, 'Near', [10, 0, 0, 0, 0]);
      await join(far, 'Far', [200, 0, 150, 0, 0]);
      const ackMover = await join(mover, 'Mover', [0, 0, 0, 0, 0]);
      await wait(150);

      let farSaw = false;
      far.on('snapshot', (s) => {
        if (s.s.some((e) => e[0] === ackMover.self.id)) farSaw = true;
      });
      const nearSaw = snapshotWith(near, ackMover.self.id);
      mover.emit('state', [5, 0, 5, 0.5, 1]);
      await nearSaw;
      await wait(150);
      expect(farSaw).toBe(false);
    } finally {
      for (const c of clients.splice(0)) c.disconnect();
      await server.close();
    }
  });
});
