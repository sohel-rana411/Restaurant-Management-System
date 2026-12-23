
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { localMedia } from './vite-media.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const backend = env.API_PROXY_TARGET || 'https://restaurant-management-system-1-z6t0.onrender.com';

  return {
    plugins: [
      react(),
      localMedia(env.MEDIA_ROOT || '../backend/media'),
    ],

    server: {
      host: true,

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
