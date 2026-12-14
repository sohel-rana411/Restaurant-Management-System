import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { localMedia } from './vite-media.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Where the Django backend runs. Use your ngrok URL here when testing payments.
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:8000';
  // The backend's media folder, where uploaded food photos are saved.
  const mediaRoot = path.resolve(process.cwd(), env.MEDIA_ROOT || '../backend/media');

  // Server-to-server proxy (no CORS involved). Adds the ngrok header so the
  // ngrok browser-warning page is never returned to the dev server.
  const backendProxy = () => ({
    target,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => {
        proxyReq.setHeader('ngrok-skip-browser-warning', 'true');
      });
    },
  });

  return {
    plugins: [react(), localMedia(mediaRoot)],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': backendProxy(),
        '/media': backendProxy(),
      },
    },
  };
});
