import type { Db } from '../db.js';

export interface SupporterEntry {
  username: string;
  amount_cents?: number;
  total_cents?: number;
  orders?: number;
  code?: string;
  date: string;
}

const PAID_COMPLETED = "o.payment_status = 'Paid' AND o.order_status = 'Completed'";

export function getTopSupporter(db: Db): SupporterEntry | null {
  const row = db
    .prepare(
      `SELECT u.username AS username, SUM(o.total_cents) AS total_cents, COUNT(*) AS orders,
              MAX(COALESCE(o.completed_at, o.created_at)) AS date
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE ${PAID_COMPLETED}
       GROUP BY o.user_id
       ORDER BY total_cents DESC, u.username ASC
       LIMIT 1`,
    )
    .get() as { username: string; total_cents: number; orders: number; date: string } | undefined;
  return row ?? null;
}

export function getRecentSupporters(db: Db, limit = 5): SupporterEntry[] {
  const rows = db
    .prepare(
      `SELECT u.username AS username, o.total_cents AS amount_cents, o.code AS code,
              COALESCE(o.completed_at, o.created_at) AS date
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE ${PAID_COMPLETED}
       ORDER BY COALESCE(o.completed_at, o.created_at) DESC, o.id DESC
       LIMIT ?`,
    )
    .all(limit) as unknown as Array<{ username: string; amount_cents: number; code: string; date: string }>;
  return rows;
}

export function getShopStats(db: Db): { visitors: number; members: number } {
  const visitors = (db.prepare("SELECT value FROM site_stats WHERE key = 'visitors'").get() as { value: number } | undefined)
    ?.value ?? 0;
  const members = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
  return { visitors, members };
}
