import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { createDatabase, type DbInstance } from './db/client.js';
import { runMigrations } from './db/schema.js';
import { seedDatabase } from './db/seed.js';
import { createAuthRouter } from './routes/auth.js';
import { createBillingRouter } from './routes/billing.js';
import { createPortfolioRouter } from './routes/portfolio.js';
import { getBillingMode } from './lib/stripe.js';

export interface CreateAppOptions {
  dbPath?: string;
  staticDir?: string;
}

export interface CareWatchAppBundle {
  app: Express;
  db: DbInstance;
}

export function createApp(options: CreateAppOptions = {}): CareWatchAppBundle {
  const db = createDatabase(options.dbPath);
  runMigrations(db);
  seedDatabase(db);

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Normalize reverse-proxy subpath prefix if forwarded verbatim (e.g. /preview/carewatch/...)
  const subpathPrefix = process.env.CAREWATCH_SUBPATH_PREFIX || '/preview/carewatch';
  app.use((req, _res, next) => {
    if (req.url === subpathPrefix) {
      req.url = '/';
    } else if (req.url.startsWith(`${subpathPrefix}/`)) {
      req.url = req.url.slice(subpathPrefix.length) || '/';
    }
    next();
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const agenciesCount = db.prepare('SELECT COUNT(*) as total FROM agencies').get() as { total: number };
    res.json({
      ok: true,
      service: 'carewatch',
      stage: 1,
      billingMode: getBillingMode(),
      dbReady: true,
      seededAgencies: Number(agenciesCount.total),
    });
  });

  // Stage 1 API Routers
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/billing', createBillingRouter(db));
  app.use('/api', createPortfolioRouter(db));

  // Unmatched API paths return structured JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve compiled Vite production client (subpath-safe with base: './')
  const staticDir = options.staticDir ?? path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(staticDir)) {
    const assetsDir = path.join(staticDir, 'assets');

    // Support relative ./assets/* resolution even when loaded from nested routes (/billing, /sites/:id, /s/:slug)
    app.get(/\/assets\/([^/]+)$/, (req, res, next) => {
      const filename = req.params[0];
      const safeName = path.basename(filename);
      const assetPath = path.join(assetsDir, safeName);
      if (fs.existsSync(assetPath)) {
        res.sendFile(assetPath);
        return;
      }
      next();
    });

    app.use(express.static(staticDir, { index: 'index.html' }));

    // SPA fallback for client routes
    app.get('*', (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).send('CareWatch API server running. Run `npm run build` to serve the production UI.');
    });
  }

  return { app, db };
}
