import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'vite';
import { terrainDeltas } from './shared/terrainCodec.ts';
import react from '@vitejs/plugin-react';

const SERVER_PORT = Number(process.env.SERVER_PORT ?? 3001);

// The game server (Express + Socket.IO) runs on SERVER_PORT in development.
// Proxying it through Vite keeps the client same-origin, so the exact same
// client code works in dev, in a LAN test, and in the single-process build.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'campus-terrain',
      enforce: 'pre',
      async load(id) {
        if (!id.endsWith('/terrain.bin?packed')) return;
        // During development keep using the raw file, including HMR updates.
        if (this.meta.watchMode) return 'export default ""';
        const path = id.split('?')[0];
        const metadata = path.replace(/\.bin$/, '.json');
        this.addWatchFile(path);
        this.addWatchFile(metadata);
        const { nx, nz } = JSON.parse(await readFile(metadata, 'utf8'));
        const raw = await readFile(path);
        if (raw.length !== nx * nz * 2) throw Error('Terrain size differs from terrain.json');
        const deltas = terrainDeltas(new Int16Array(raw.buffer, raw.byteOffset, nx * nz), nx);
        const ref = this.emitFile({ type: 'asset', name: 'elevation.dat', source: gzipSync(deltas, { level: 9 }) });
        return 'export default import.meta.ROLLUP_FILE_URL_' + ref;
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: false,
    proxy: {
      '/socket.io': { target: `http://localhost:${SERVER_PORT}`, ws: true, changeOrigin: true },
      '/api': { target: `http://localhost:${SERVER_PORT}`, changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
});
