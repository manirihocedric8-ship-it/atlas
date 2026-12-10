import express from 'express';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { initDatabase } from './src/server/db.ts';
import { apiRouter } from './src/server/routes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Initialize Database & ensure initial tables & Rwanda seed records
initDatabase();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static assets folders
app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));
app.use('/assets', express.static(path.resolve(__dirname, 'public/assets')));
app.use('/assets', express.static(path.resolve(__dirname, 'src/assets')));
app.use(express.static(path.resolve(__dirname, 'public')));

app.get('/favicon.ico', (_req, res) => {
  const svgIcon = path.resolve(__dirname, 'public/favicon.svg');
  if (fs.existsSync(svgIcon)) {
    res.type('image/svg+xml');
    return res.sendFile(svgIcon);
  }
  return res.status(204).end();
});

// Mount API routes
app.use('/api', apiRouter);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndex = path.resolve(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        return res.sendFile(distIndex);
      }
      return res.sendFile(path.resolve(__dirname, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atlas Store Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
