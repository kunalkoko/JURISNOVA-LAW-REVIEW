import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createDatabase } from './server/db.ts';
import { createApiRouter } from './server/apiRouter.ts';

function resolveServerPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    }
  }
  const envPort = Number(process.env.PORT);
  return Number.isInteger(envPort) && envPort > 0 ? envPort : 3000;
}

async function startServer() {
  const app = express();
  const PORT = resolveServerPort();
  const distDir = path.resolve(process.cwd(), 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && hasBuiltDist);

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  const { db, uploadsDir } = createDatabase();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'jurisnova-law-review' });
  });

  app.use('/api', createApiRouter(db, uploadsDir));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distAssetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(distAssetsDir)) {
      app.use(
        '/assets',
        express.static(distAssetsDir, {
          maxAge: '1y',
          immutable: true,
        })
      );
    }
    app.use(
      express.static(distDir, {
        index: false,
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/') || /\.[a-z0-9]{2,8}$/i.test(req.path)) {
        res.status(404).send('Not found');
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexPath);
      } else {
        res.status(503).send('Application build not found. Run npm run build first.');
      }
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`JurisNova Law Review (JNLR) server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      try {
        db.close();
      } catch {
        // Ignore already-closed database on exit
      }
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start JurisNova Law Review server:', err);
  process.exit(1);
});
