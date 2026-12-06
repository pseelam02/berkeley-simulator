import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const SERVER_PORT = Number(process.env.SERVER_PORT ?? 3001);

// The game server (Express + Socket.IO) runs on SERVER_PORT in development.
// Proxying it through Vite keeps the client same-origin, so the exact same
// client code works in dev, in a LAN test, and in the single-process build.
export default defineConfig({
  plugins: [react()],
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
