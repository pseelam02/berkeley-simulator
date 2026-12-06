import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { createGameServer } from './app';

const PORT = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : null;
const staticDir = process.env.STATIC_DIR ?? path.resolve(process.cwd(), 'dist/client');

const server = createGameServer({
  staticDir,
  corsOrigin,
  snapshotHz: process.env.SNAPSHOT_HZ ? Number(process.env.SNAPSHOT_HZ) : undefined,
  roomCapacity: process.env.ROOM_CAPACITY ? Number(process.env.ROOM_CAPACITY) : undefined,
});

server
  .listen(PORT, HOST)
  .then((port) => {
    console.log(`[server] Berkeley Simulator game server listening on http://localhost:${port}`);
    for (const list of Object.values(networkInterfaces())) {
      for (const net of list ?? []) {
        if (net.family === 'IPv4' && !net.internal) console.log(`[server]   on your network: http://${net.address}:${port}`);
      }
    }
  })
  .catch((err) => {
    console.error(`[server] could not listen on port ${PORT}:`, err.message);
    process.exit(1);
  });

function shutdown(): void {
  server.close().finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
