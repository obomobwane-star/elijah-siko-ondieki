import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function r2DevApiPlugin() {
  return {
    name: 'r2-dev-api',
    configureServer(server: {
      middlewares: {
        use: (
          fn: (
            req: import('http').IncomingMessage,
            res: import('http').ServerResponse,
            next: () => void
          ) => void
        ) => void;
      };
    }) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        if (!rawUrl.startsWith('/api/r2/')) {
          return next();
        }
        const pathname = rawUrl.split('?')[0];
        const handlers = await import('./api/_lib/handlers.js');
        const map: Record<
          string,
          (
            q: import('http').IncomingMessage,
            r: import('http').ServerResponse
          ) => Promise<void>
        > = {
          '/api/r2/status': handlers.handleStatus,
          '/api/r2/presign-upload': handlers.handlePresignUpload,
          '/api/r2/verify-upload': handlers.handleVerifyUpload,
          '/api/r2/media': handlers.handlePublicMedia,
          '/api/r2/signed-url': handlers.handleSignedReadUrl,
          '/api/r2/replace': handlers.handleReplaceObject,
          '/api/r2/object': handlers.handleDeleteObject,
          '/api/r2/list': handlers.handleListObjects,
          '/api/r2/migrate-url': handlers.handleMigrateUrl,
        };
        const fn = map[pathname];
        if (!fn) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API endpoint not found.' }));
          return;
        }
        await fn(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), r2DevApiPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
