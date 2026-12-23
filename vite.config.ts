import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import dotenv from 'dotenv';

dotenv.config();

const DEV_FUNCTION_MAP: Record<string, string> = {
  '/api/health': './netlify/functions/health.ts',
  '/api/admin/auth-status': './netlify/functions/admin-auth-status.ts',
  '/api/admin/setup': './netlify/functions/admin-setup.ts',
  '/api/admin/login': './netlify/functions/admin-login.ts',
  '/api/admin/session': './netlify/functions/admin-session.ts',
  '/api/admin/logout': './netlify/functions/admin-logout.ts',
  '/api/maps/reverse-geocode': './netlify/functions/maps-reverse-geocode.ts',
  '/api/maps/geocode': './netlify/functions/maps-geocode.ts',
  '/api/payments/momo/capabilities': './netlify/functions/momo-capabilities.ts',
  '/api/payments/momo/initiate': './netlify/functions/momo-initiate.ts',
  '/api/payments/momo/webhook': './netlify/functions/momo-webhook.ts',
};

/**
 * Dev-only bridge so Netlify Functions answer /api/* during `vite dev` (AI Studio preview)
 * without Express or a separate backend server. Ignored completely during `vite build`.
 */
function netlifyFunctionsDevBridge(): Plugin {
  return {
    name: 'atlas-netlify-functions-dev-bridge',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        const qIndex = rawUrl.indexOf('?');
        const pathname = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
        if (!pathname.startsWith('/api/')) {
          return next();
        }

        const queryStringParameters: Record<string, string> = {};
        if (qIndex !== -1) {
          const sp = new URLSearchParams(rawUrl.slice(qIndex + 1));
          sp.forEach((v, k) => {
            queryStringParameters[k] = v;
          });
        }

        let targetModule = DEV_FUNCTION_MAP[pathname];
        if (!targetModule && pathname.startsWith('/api/payments/momo/status/')) {
          targetModule = './netlify/functions/momo-status.ts';
          const refPart = pathname.slice('/api/payments/momo/status/'.length);
          queryStringParameters.reference = decodeURIComponent(refPart);
        }

        if (!targetModule) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API endpoint not found' }));
          return;
        }

        try {
          const chunks: Buffer[] = [];
          await new Promise<void>((resolve, reject) => {
            req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
            req.on('end', () => resolve());
            req.on('error', reject);
          });
          const bodyStr = chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : '';

          const headers: Record<string, string | undefined> = {};
          for (const [k, v] of Object.entries(req.headers)) {
            headers[k] = Array.isArray(v) ? v.join(', ') : v;
          }
          if (!headers['x-forwarded-for'] && req.socket?.remoteAddress) {
            headers['x-forwarded-for'] = req.socket.remoteAddress;
          }

          const mod = await server.ssrLoadModule(targetModule);
          const result = await mod.handler({
            httpMethod: req.method || 'GET',
            path: pathname,
            rawUrl,
            headers,
            queryStringParameters,
            body: bodyStr,
            isBase64Encoded: false
          });

          const fnResult = result as {
            statusCode?: number;
            headers?: Record<string, string | number | readonly string[] | undefined>;
            body?: string;
          };
          res.statusCode = fnResult.statusCode || 200;
          if (fnResult.headers) {
            for (const [k, v] of Object.entries(fnResult.headers)) {
              if (v !== undefined) {
                res.setHeader(k, v);
              }
            }
          }
          res.end(fnResult.body || '');
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: err?.message || 'Function execution error' }));
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), netlifyFunctionsDevBridge()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
