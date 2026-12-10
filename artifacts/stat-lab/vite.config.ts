import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

const envDir = import.meta.dirname;
// Package .env wins over inherited shell env (e.g. API PORT=8080).
const env = {
  ...process.env,
  ...loadEnv(process.env.NODE_ENV ?? 'development', envDir, ''),
};

const rawPort = env.PORT;

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = env.BASE_PATH;

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

/** Same-origin proxy for GET /projects `files[].fileLink` so the browser can load storage URLs without CORS. */
function fileLinkProxyPlugin() {
  const handler = async (req: any, res: any, next: () => void) => {
    try {
      const host = req.headers.host || 'localhost';
      const requestUrl = new URL(req.url || '/', `http://${host}`);
      const link = requestUrl.searchParams.get('url');
      if (!link) {
        res.statusCode = 400;
        res.end('Missing url');
        return;
      }
      const upstream = await fetch(link, {
        headers: {
          Accept: '*/*',
        },
      });
      res.statusCode = upstream.status;
      const contentType = upstream.headers.get('content-type');
      if (contentType) res.setHeader('Content-Type', contentType);
      const contentDisposition = upstream.headers.get('content-disposition');
      if (contentDisposition) res.setHeader('Content-Disposition', contentDisposition);
      res.setHeader('Cache-Control', 'private, max-age=60');
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.end(buffer);
    } catch (error) {
      res.statusCode = 502;
      res.end(error instanceof Error ? error.message : 'Upstream file fetch failed');
    }
  };

  const mount = (middlewares: { use: (path: string, handler: typeof handler) => void }) => {
    middlewares.use('/__file_proxy', handler);
    // When the app is served under BASE_PATH, also mount there.
    const normalizedBase = String(basePath || '').replace(/\/$/, '');
    if (normalizedBase && normalizedBase !== '/') {
      middlewares.use(`${normalizedBase}/__file_proxy`, handler);
    }
  };

  return {
    name: 'statlab-file-link-proxy',
    configureServer(server: { middlewares: { use: Function } }) {
      mount(server.middlewares as any);
    },
    configurePreviewServer(server: { middlewares: { use: Function } }) {
      mount(server.middlewares as any);
    },
  };
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss({ optimize: false }),
    runtimeErrorOverlay(),
    fileLinkProxyPlugin(),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: env.API_PROXY_TARGET ?? 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
