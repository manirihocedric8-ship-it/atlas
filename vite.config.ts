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
  '/api/admin/settings': './netlify/functions/admin-settings.ts',
  '/api/admin/whatsapp-status': './netlify/functions/admin-whatsapp-status.ts',
  '/api/admin/whatsapp-retry': './netlify/functions/admin-whatsapp-retry.ts',
  '/api/notifications/whatsapp-order': './netlify/functions/whatsapp-order-notify.ts',
  '/api/maps/reverse-geocode': './netlify/functions/maps-reverse-geocode.ts',
  '/api/maps/geocode': './netlify/functions/maps-geocode.ts',
  '/api/payments/momo/capabilities': './netlify/functions/momo-capabilities.ts',
  '/api/payments/momo/initiate': './netlify/functions/momo-initiate.ts',
  '/api/payments/momo/webhook': './netlify/functions/momo-webhook.ts',
};

const NETLIFY_FUNCTION_NAMES = new Set([
  'health',
  'admin-auth-status',
  'admin-setup',
  'admin-login',
  'admin-session',
  'admin-logout',
  'admin-settings',
  'admin-whatsapp-status',
  'admin-whatsapp-retry',
  'whatsapp-order-notify',
  'maps-reverse-geocode',
  'maps-geocode',
  'momo-capabilities',
  'momo-initiate',
  'momo-status',
  'momo-webhook',
]);

function resolveDevFunctionTarget(rawPathname: string): { targetModule?: string; extraQuery?: Record<string, string> } {
  const pathname = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, '') : rawPathname;
  if (DEV_FUNCTION_MAP[pathname]) {
    return { targetModule: DEV_FUNCTION_MAP[pathname] };
  }
  if (pathname.startsWith('/api/payments/momo/status/')) {
    const refPart = pathname.slice('/api/payments/momo/status/'.length);
    return {
      targetModule: './netlify/functions/momo-status.ts',
      extraQuery: { reference: decodeURIComponent(refPart) },
    };
  }
  if (pathname.startsWith('/.netlify/functions/')) {
    const fnName = pathname.slice('/.netlify/functions/'.length).split('/')[0];
    if (NETLIFY_FUNCTION_NAMES.has(fnName)) {
      return { targetModule: `./netlify/functions/${fnName}.ts` };
    }
  }
  return {};
}

type NetlifyHandlerLoader = (modulePath: string) => Promise<{ handler?: (event: any) => Promise<any> }>;

function createNetlifyBridgeMiddleware(loadModule: NetlifyHandlerLoader) {
  return async (req: any, res: any, next: any) => {
    const rawUrl = req.url || '';
    const qIndex = rawUrl.indexOf('?');
    const pathname = qIndex === -1 ? rawUrl : rawUrl.slice(0, qIndex);
    if (!pathname.startsWith('/api/') && !pathname.startsWith('/.netlify/functions/')) {
      return next();
    }

    const queryStringParameters: Record<string, string> = {};
    if (qIndex !== -1) {
      const sp = new URLSearchParams(rawUrl.slice(qIndex + 1));
      sp.forEach((v, k) => {
        queryStringParameters[k] = v;
      });
    }

    const { targetModule, extraQuery } = resolveDevFunctionTarget(pathname);
    if (extraQuery) {
      Object.assign(queryStringParameters, extraQuery);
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
        req.on('data', (chunk: any) => chunks.push(Buffer.from(chunk)));
        req.on('end', () => resolve());
        req.on('error', reject);
      });
      const bodyStr = chunks.length > 0 ? Buffer.concat(chunks).toString('utf8') : '';

      const headers: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(req.headers || {})) {
        headers[k] = Array.isArray(v) ? v.join(', ') : (v as string | undefined);
      }
      if (!headers['x-forwarded-for'] && req.socket?.remoteAddress) {
        headers['x-forwarded-for'] = req.socket.remoteAddress;
      }

      const mod = await loadModule(targetModule);
      if (typeof mod?.handler !== 'function') {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Function handler not found' }));
        return;
      }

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
  };
}

/**
 * Dev/preview-only bridge so Netlify Functions answer /api/* and /.netlify/functions/*
 * during `vite dev` and `vite preview` without Express or a separate backend server.
 * Ignored completely during `vite build`.
 */
function netlifyFunctionsDevBridge(): Plugin {
  return {
    name: 'atlas-netlify-functions-dev-bridge',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(createNetlifyBridgeMiddleware((modPath) => server.ssrLoadModule(modPath)));
    },
    configurePreviewServer(server) {
      let cachedModulesPromise: Promise<Record<string, { handler?: (event: any) => Promise<any> }>> | null = null;
      const loadForPreview: NetlifyHandlerLoader = async (modPath) => {
        if (!cachedModulesPromise) {
          cachedModulesPromise = (async () => {
            const { build } = await import('esbuild');
            const os = await import('node:os');
            const fs = await import('node:fs');
            const { createRequire } = await import('node:module');
            const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-preview-fn-'));
            const fnNames = Array.from(NETLIFY_FUNCTION_NAMES);
            const importLines = fnNames.map(
              (name, i) => `import * as fn_${i} from ${JSON.stringify(path.resolve(`netlify/functions/${name}.ts`))};`
            );
            const mapEntries = fnNames.map((name, i) => `  ${JSON.stringify(name)}: fn_${i},`).join('\n');
            const entryFile = path.join(tmpDir, 'entry.ts');
            const outFile = path.join(tmpDir, 'bundle.cjs');
            fs.writeFileSync(entryFile, `${importLines.join('\n')}\nexport const handlers = {\n${mapEntries}\n};\n`);
            await build({
              entryPoints: [entryFile],
              bundle: true,
              platform: 'node',
              target: 'node20',
              format: 'cjs',
              outfile: outFile,
            });
            const req = createRequire(import.meta.url);
            return req(outFile).handlers;
          })();
        }
        const registry = await cachedModulesPromise;
        const fnName = path.basename(modPath, '.ts');
        return registry[fnName] || {};
      };
      server.middlewares.use(createNetlifyBridgeMiddleware(loadForPreview));
    },
  };
}

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || './',
    plugins: [react(), tailwindcss(), netlifyFunctionsDevBridge()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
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
