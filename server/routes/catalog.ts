import { Router } from 'express';
import type { Db } from '../db.js';
import { asyncRoute } from '../http.js';
import { clientIp, RateLimiter } from '../security.js';
import { listActiveProducts } from '../services/catalog.js';
import { getRecentSupporters, getShopStats, getTopSupporter } from '../services/supporters.js';

export interface PublicConfig {
  discordUrl: string;
  serverIp: string;
  serverPort: string;
  launchDate: string;
  status: string;
}

export function createCatalogRoutes(db: Db, publicConfig: PublicConfig): Router {
  const router = Router();
  const visitLimiter = new RateLimiter(60, 60 * 60 * 1000);

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  router.get('/config', (_req, res) => {
    res.json(publicConfig);
  });

  router.get(
    '/products',
    asyncRoute((_req, res) => {
      res.json({ products: listActiveProducts(db) });
    }),
  );

  router.get(
    '/shop/overview',
    asyncRoute((_req, res) => {
      res.json({
        topSupporter: getTopSupporter(db),
        recentSupporters: getRecentSupporters(db, 5),
        stats: getShopStats(db),
      });
    }),
  );

  router.post(
    '/visit',
    asyncRoute((req, res) => {
      if (!visitLimiter.consume(clientIp(req))) {
        const stats = getShopStats(db);
        res.json({ visitors: stats.visitors });
        return;
      }
      db.prepare("UPDATE site_stats SET value = value + 1 WHERE key = 'visitors'").run();
      const stats = getShopStats(db);
      res.json({ visitors: stats.visitors });
    }),
  );

  return router;
}
