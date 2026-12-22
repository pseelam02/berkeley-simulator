// Use an ephemeral loopback-only server. The host and synthetic peers share
// a process, so memory and event loop results cover both sides together.
import assert from 'node:assert/strict';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { io, type Socket } from 'socket.io-client';
import { createGameServer } from '../server/app';
import { NET } from '../shared/constants';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol';

const count = Number(process.argv[2] ?? 24);
const seconds = Number(process.argv[3] ?? 60);
assert.ok(Number.isInteger(count) && count >= 2 && count <= NET.roomCapacity, 'Choose between 2 and 64 players');
assert.ok(Number.isInteger(seconds) && seconds >= 5 && seconds <= 3600, 'Choose between 5 and 3600 seconds');
const server = createGameServer();
const clients: Socket<ServerToClientEvents, ClientToServerEvents>[] = [];
const loop = monitorEventLoopDelay({ resolution: 5 });
let move: ReturnType<typeof setInterval> | undefined;
try {
  const port = await server.listen(0, '127.0.0.1');
  const packets = Array.from({ length: count }, () => 0);
  const seen = Array.from({ length: count }, () => new Set<number>());
  let snapshotBytes = 0,
    disconnects = 0;
  const peers = await Promise.all(
    packets.map(async (_, index) => {
      const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io('http://127.0.0.1:' + port, {
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
      });
      clients.push(socket);
      socket.on('disconnect', () => disconnects++);
      socket.on('snapshot', (snapshot) => {
        packets[index]++;
        snapshotBytes += Buffer.byteLength(JSON.stringify(snapshot));
        for (const entry of snapshot.s) seen[index].add(entry[0]);
      });
      const ack = await socket.timeout(10000).emitWithAck('join', { name: 'Walker' + index });
      if (!ack.ok) throw Error(ack.error);
      return ack.self.id;
    }),
  );
  assert.equal(server.rooms.all().length, 1);
  await sleep(300);
  packets.fill(0);
  seen.forEach((group) => group.clear());
  snapshotBytes = 0;
  let frame = 0;
  const rssMiB = () => Math.round(process.memoryUsage().rss / 1048576);
  const memory = [rssMiB()];
  loop.enable();
  move = setInterval(
    () => {
      frame++;
      // Eight abreast in a tight cluster. Reverse travel every 10 seconds.
      const z = 15 + Number((Math.abs((frame % 300) - 150) * 0.3).toFixed(2));
      clients.forEach((client, i) => client.volatile.emit('state', [i % 8, 0, z + Math.floor(i / 8), 0, 1]));
    },
    Math.round(1000 / NET.clientSendHz),
  );
  for (let t = 0; t < seconds; t += 15) {
    await sleep(Math.min(15, seconds - t) * 1000);
    memory.push(rssMiB());
  }
  loop.disable();
  console.log(
    JSON.stringify({
      count,
      seconds,
      disconnects,
      minPackets: Math.min(...packets),
      snapshotBytes,
      minPeersSeen: Math.min(...seen.map((group) => group.size)),
      processRssMiB: memory,
      loopP95Ms: Math.round(loop.percentile(95) / 10000) / 100,
    }),
  );
  assert.equal(disconnects, 0);
  assert.equal(server.rooms.online, count);
  assert.ok(Math.min(...packets) >= seconds * NET.snapshotHz * 0.7, 'Too few updates for a moving crowd');
  seen.forEach((group, i) => assert.deepEqual(group, new Set(peers.filter((id) => id !== peers[i]))));
} finally {
  clearInterval(move);
  loop.disable();
  clients.forEach((socket) => socket.disconnect());
  await server.close();
}
