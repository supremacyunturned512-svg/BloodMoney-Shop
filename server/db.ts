import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

export interface UserRow {
  id: number;
  email: string;
  username: string;
  ingame_name: string;
  steam64: string;
  password_hash: string;
  role: number;
  created_at: string;
}

export interface ProductRow {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: 'ranks' | 'upgrades' | 'vault';
  price_cents: number;
  requires_key: string | null;
  grants_key: string;
  badge: string | null;
  highlights: string;
  sort_order: number;
  active: number;
  locked: number;
}

export interface OrderRow {
  id: number;
  code: string;
  user_id: number;
  is_gift: number;
  steam64: string;
  gift_steam64: string;
  items_json: string;
  total_cents: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  delivery_status: string;
  notes: string;
  admin_notes: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface SuggestionRow {
  id: number;
  user_id: number | null;
  username: string;
  type: string;
  text: string;
  status: string;
  created_at: string;
}

export interface GiftCodeRow {
  id: number;
  code: string;
  item_key: string;
  created_by: number | null;
  created_at: string;
  used_by: number | null;
  used_by_username: string;
  used_at: string | null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  ingame_name TEXT NOT NULL DEFAULT '',
  steam64 TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role INTEGER NOT NULL DEFAULT 0 CHECK (role IN (0, 1, 2, 8, 9)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('ranks', 'upgrades', 'vault')),
  price_cents INTEGER NOT NULL CHECK (price_cents > 0),
  requires_key TEXT,
  grants_key TEXT NOT NULL,
  badge TEXT,
  highlights TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  locked INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_gift INTEGER NOT NULL DEFAULT 0,
  steam64 TEXT NOT NULL DEFAULT '',
  gift_steam64 TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL,
  total_cents INTEGER NOT NULL CHECK (total_cents > 0),
  payment_method TEXT NOT NULL DEFAULT 'manual',
  payment_status TEXT NOT NULL DEFAULT 'Awaiting Payment'
    CHECK (payment_status IN ('Awaiting Payment', 'Paid', 'Refunded')),
  order_status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (order_status IN ('Pending', 'Processing', 'Completed', 'Failed', 'Refunded')),
  delivery_status TEXT NOT NULL DEFAULT 'Queued'
    CHECK (delivery_status IN ('Queued', 'Delivered', 'Manual Required', 'Failed')),
  notes TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_orders_payment ON orders(payment_status);

CREATE TABLE IF NOT EXISTS user_items (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'order',
  granted_at TEXT NOT NULL,
  PRIMARY KEY (user_id, item_key)
);

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'suggestion' CHECK (type IN ('suggestion', 'bug', 'feedback')),
  text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Planned', 'Done', 'Dismissed')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_suggestions_user ON suggestions(user_id);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(status);

CREATE TABLE IF NOT EXISTS gift_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  item_key TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  used_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  used_by_username TEXT NOT NULL DEFAULT '',
  used_at TEXT
);

CREATE TABLE IF NOT EXISTS site_stats (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
`;

export function openDb(dbPath: string): Db {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    try {
      db.exec('PRAGMA journal_mode = WAL;');
    } catch {
      // WAL is an optimization; ignore if the filesystem does not support it.
    }
  }
  db.exec(SCHEMA);
  // Migrate older databases that predate the `locked` column.
  try {
    db.exec('ALTER TABLE products ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;');
  } catch {
    // Column already exists; ignore.
  }
  db.prepare('INSERT OR IGNORE INTO site_stats (key, value) VALUES (?, ?)').run('visitors', 0);
  return db;
}

export function nowIso(): string {
  return new Date().toISOString();
}
