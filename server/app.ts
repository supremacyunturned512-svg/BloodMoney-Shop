import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { AppConfig } from './config.js';
import type { Db } from './db.js';
import { ApiError } from './http.js';
import { attachUser } from './security.js';
import { createAccountRoutes } from './routes/account.js';
import { createAdminRoutes } from './routes/admin.js';
import { createAuthRoutes } from './routes/auth.js';
import { createCatalogRoutes, type PublicConfig } from './routes/catalog.js';
import { createOrderRoutes } from './routes/orders.js';

export interface CreateAppOptions {
  db: Db;
  config: AppConfig;
  publicConfig: PublicConfig;
  distDir?: string;
}

export function createApp({ db, config, publicConfig, distDir }: CreateAppOptions) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.use(express.json({ limit: '32kb' }));
  app.use(attachUser(db));

  app.use('/api', createCatalogRoutes(db, publicConfig));
  app.use('/api/auth', createAuthRoutes(db, config));
  app.use('/api/account', createAccountRoutes(db, config));
  app.use('/api/orders', createOrderRoutes(db));

  // Admin routes mount at /api/admin. Suggest/gift-code player routes live under /api/account.
  app.use('/api/admin', createAdminRoutes(db));

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found.' });
  });

  const distReady = distDir && fs.existsSync(path.join(distDir, 'index.html'));
  if (distReady && distDir) {
    app.use(express.static(distDir, { index: false }));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      res.setHeader('Content-Security-Policy', [
        "default-src 'self'",
        "img-src 'self' data:",
        "style-src 'self' 'unsafe-inline'",
        "script-src 'self'",
        "font-src 'self' data:",
        "connect-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; '));
      res.sendFile('index.html', { root: distDir, dotfiles: 'allow' });
    });
  }

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: err.message, ...(err.fields ? { fields: err.fields } : {}) });
      return;
    }
    if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }
    if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body is too large.' });
      return;
    }
    console.error('[server] unhandled error:', err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}
