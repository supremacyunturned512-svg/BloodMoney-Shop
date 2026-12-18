import type { Db, ProductRow } from '../db.js';

export interface PublicProduct {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: ProductRow['category'];
  price_cents: number;
  requires_key: string | null;
  grants_key: string;
  badge: string | null;
  highlights: string[];
  active: boolean;
  locked: boolean;
}

export interface OwnedItem {
  key: string;
  name: string;
  granted_at: string;
}

export function parseProduct(row: ProductRow): PublicProduct {
  let highlights: string[] = [];
  try {
    const parsed = JSON.parse(row.highlights);
    if (Array.isArray(parsed)) highlights = parsed.filter((h): h is string => typeof h === 'string');
  } catch {
    highlights = [];
  }
  return {
    id: row.id,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    category: row.category,
    price_cents: row.price_cents,
    requires_key: row.requires_key,
    grants_key: row.grants_key,
    badge: row.badge,
    highlights,
    active: row.active === 1,
    locked: row.locked === 1,
  };
}

const CATEGORY_ORDER = "CASE category WHEN 'ranks' THEN 0 WHEN 'upgrades' THEN 1 ELSE 2 END";

export function listActiveProducts(db: Db): PublicProduct[] {
  const rows = db
    .prepare(`SELECT * FROM products WHERE active = 1 ORDER BY ${CATEGORY_ORDER}, sort_order ASC`)
    .all() as unknown as ProductRow[];
  return rows.map(parseProduct);
}

export function listAllProducts(db: Db): PublicProduct[] {
  const rows = db
    .prepare(`SELECT * FROM products ORDER BY ${CATEGORY_ORDER}, sort_order ASC`)
    .all() as unknown as ProductRow[];
  return rows.map(parseProduct);
}

export function getProduct(db: Db, id: string): ProductRow | undefined {
  return db.prepare('SELECT * FROM products WHERE id = ?').get(id) as ProductRow | undefined;
}

export function getOwnedKeys(db: Db, userId: number): string[] {
  const rows = db.prepare('SELECT item_key FROM user_items WHERE user_id = ?').all(userId) as unknown as Array<{
    item_key: string;
  }>;
  return rows.map((r) => r.item_key);
}

export function getOwnedItems(db: Db, userId: number): OwnedItem[] {
  const rows = db
    .prepare(
      `SELECT ui.item_key AS key, ui.granted_at AS granted_at,
              COALESCE(
                (SELECT name FROM products p WHERE p.grants_key = ui.item_key
                 ORDER BY CASE p.category WHEN 'ranks' THEN 0 WHEN 'upgrades' THEN 1 ELSE 2 END, p.sort_order ASC
                 LIMIT 1),
                ui.item_key
              ) AS name
       FROM user_items ui
       WHERE ui.user_id = ?
       ORDER BY ui.granted_at DESC`,
    )
    .all(userId) as unknown as OwnedItem[];
  return rows;
}

export function grantItem(db: Db, userId: number, itemKey: string, source = 'order'): boolean {
  const result = db
    .prepare('INSERT OR IGNORE INTO user_items (user_id, item_key, source, granted_at) VALUES (?, ?, ?, ?)')
    .run(userId, itemKey, source, new Date().toISOString());
  return Number(result.changes) > 0;
}

export function productNameForKey(db: Db, key: string): string {
  const row = db.prepare('SELECT name FROM products WHERE grants_key = ? OR id = ? LIMIT 1').get(key, key) as
    | { name: string }
    | undefined;
  return row?.name ?? key;
}
