import fs from 'node:fs';
import path from 'node:path';

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/**
 * Dev-only plugin: serves /media/* straight from the backend's MEDIA_ROOT folder.
 *
 * Why: Django only serves uploaded files when DEBUG=True, and backend/config/settings.py
 * hard-codes DEBUG=False, so /media/... returns 404 and food photos never show.
 * Files that are not found here fall through to the /media proxy in vite.config.js.
 */
export function localMedia(mediaRoot) {
  const root = path.resolve(mediaRoot);

  return {
    name: 'local-media',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();

        let pathname;
        try {
          pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        } catch {
          return next();
        }
        if (!pathname.startsWith('/media/')) return next();

        const file = path.resolve(root, '.' + pathname.slice('/media'.length));
        if (!file.startsWith(root + path.sep)) {
          res.statusCode = 403;
          return res.end('Forbidden');
        }
        if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return next();

        res.setHeader('Content-Type', MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}
