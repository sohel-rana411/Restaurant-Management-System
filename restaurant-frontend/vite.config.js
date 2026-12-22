
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { localMedia } from './vite-media.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const backend = env.API_PROXY_TARGET || 'http://127.0.0.1:8000';

  return {
    plugins: [
      react(),
      localMedia(env.MEDIA_ROOT || '../backend/media'),
    ],

    server: {
      host: true,
      allowedHosts: ['tweed-excusable-happier.ngrok-free.dev'],

      proxy: {
        '/api': {
          target: backend,
          changeOrigin: true,
          secure: false,
        },

        '/media': {
          target: backend,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});
