import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import * as path from 'path';
import tailwindcss from '@tailwindcss/vite';

// Plain Vite config for the standalone (non-C3) LeaseWise frontend.
// Dev: Vite serves the React app on VITE_DEV_PORT (default 5173) and proxies
// /api to the standalone Express server (API_PORT, default 4000).
// Prod: `npm run build` emits static files to dist/, which the Express
// server serves directly (see server/src/index.ts) — one process, one port.
export default defineConfig(({ mode }) => {
  const apiPort = process.env.API_PORT || '4000';
  const devPort = parseInt(process.env.VITE_DEV_PORT || '5173', 10);

  return {
    plugins: [tailwindcss(), react()],
    resolve: {
      alias: [{ find: '@', replacement: path.resolve(__dirname, './src') }],
    },
    server: {
      host: true,
      port: devPort,
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
    base: './',
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1000,
    },
    define: {
      __APP_MODE__: JSON.stringify(mode),
    },
  };
});
