import type { AppConfig } from './config.js';
import type { Db } from './db.js';
import { nowIso } from './db.js';
import { hashPassword } from './security.js';

interface SeedProduct {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: 'ranks' | 'upgrades' | 'vault';
  price_cents: number;
  requires_key: string | null;
  grants_key: string;
  badge: string | null;
  highlights: string[];
  sort_order: number;
}

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 'vip',
    name: 'VIP',
    tagline: 'The starting line.',
    description: 'Step into the server with a custom tag, queue priority, and a head start.',
    category: 'ranks',
    price_cents: 500,
    requires_key: null,
    grants_key: 'vip',
    badge: null,
    highlights: [
      'Custom VIP chat tag',
      'Priority queue access',
      'Exclusive VIP Discord role',
      'Bonus starter kit',
      'Access to the VIP lounge',
    ],
    sort_order: 1,
  },
  {
    id: 'vip-plus',
    name: 'VIP+',
    tagline: 'More room to move.',
    description: 'Everything in VIP plus a bigger kit, a custom nickname, and early event access.',
    category: 'ranks',
    price_cents: 1000,
    requires_key: null,
    grants_key: 'vip-plus',
    badge: 'Popular',
    highlights: [
      'Everything in VIP',
      'Enhanced VIP+ chat tag',
      'Larger starter kit',
      'Custom nickname in-game',
      'Early access to events',
      'Bonus in-game currency',
    ],
    sort_order: 2,
  },
  {
    id: 'mvp',
    name: 'MVP',
    tagline: 'Stand out from the crowd.',
    description: 'Reserved slot, exclusive events, and the purple MVP tag.',
    category: 'ranks',
    price_cents: 1500,
    requires_key: null,
    grants_key: 'mvp',
    badge: null,
    highlights: [
      'Everything in VIP+',
      'MVP purple chat tag',
      'Premium starter kit',
      'Reserved server slot',
      'Exclusive MVP events',
      'Custom spawn point',
      'MVP Discord channel',
    ],
    sort_order: 3,
  },
  {
    id: 'mvp-plus',
    name: 'MVP+',
    tagline: 'The top tier.',
    description: 'The full package with founder recognition, staff line access, and monthly drops.',
    category: 'ranks',
    price_cents: 2000,
    requires_key: null,
    grants_key: 'mvp-plus',
    badge: 'Best Value',
    highlights: [
      'Everything in MVP',
      'Exclusive MVP+ gradient tag',
      'Ultimate starter kit',
      'Direct staff line access',
      'Monthly bonus drops',
      'Nameplate cosmetic',
      'Founder recognition',
      'Permanent VIP perks',
    ],
    sort_order: 4,
  },
  {
    id: 'upg-vip-vipp',
    name: 'VIP → VIP+ Upgrade',
    tagline: 'Already VIP? Pay only the difference.',
    description: 'Unlock a custom nickname, a larger kit, bonus currency, and early event access.',
    category: 'upgrades',
    price_cents: 500,
    requires_key: null,
    grants_key: 'vip-plus',
    badge: null,
    highlights: ['Pay the $5 difference', 'Keeps your existing VIP time', 'Instant entitlement on delivery'],
    sort_order: 1,
  },
  {
    id: 'upg-vipp-mvp',
    name: 'VIP+ → MVP Upgrade',
    tagline: 'Move up to MVP.',
    description: 'Get a reserved slot, exclusive MVP events, a custom spawn point, and the purple MVP tag.',
    category: 'upgrades',
    price_cents: 500,
    requires_key: null,
    grants_key: 'mvp',
    badge: null,
    highlights: ['Pay the $5 difference', 'Keeps your existing VIP+ perks', 'Instant entitlement on delivery'],
    sort_order: 2,
  },
  {
    id: 'upg-mvp-mvpp',
    name: 'MVP → MVP+ Upgrade',
    tagline: 'Reach the top.',
    description: 'Gradient tag, ultimate kit, staff line access, and founder recognition.',
    category: 'upgrades',
    price_cents: 500,
    requires_key: null,
    grants_key: 'mvp-plus',
    badge: null,
    highlights: ['Pay the $5 difference', 'Keeps your existing MVP perks', 'Instant entitlement on delivery'],
    sort_order: 3,
  },
  {
    id: 'vault-15',
    name: 'Vault — 15 Slots',
    tagline: 'Start expanding your storage.',
    description: 'Increase your in-game vault storage to 15 slots.',
    category: 'vault',
    price_cents: 1000,
    requires_key: null,
    grants_key: 'vault-15',
    badge: null,
    highlights: ['15 storage slots', 'One-time upgrade'],
    sort_order: 1,
  },
  {
    id: 'vault-20',
    name: 'Vault — 20 Slots',
    tagline: 'More space for the grind.',
    description: 'Expand your vault to 20 slots.',
    category: 'vault',
    price_cents: 1500,
    requires_key: null,
    grants_key: 'vault-20',
    badge: null,
    highlights: ['20 storage slots', 'One-time upgrade'],
    sort_order: 2,
  },
  {
    id: 'vault-25',
    name: 'Vault — 25 Slots',
    tagline: 'Room for everything.',
    description: 'Expand your vault to 25 slots.',
    category: 'vault',
    price_cents: 2000,
    requires_key: null,
    grants_key: 'vault-25',
    badge: null,
    highlights: ['25 storage slots', 'One-time upgrade'],
    sort_order: 3,
  },
  {
    id: 'vault-30',
    name: 'Vault — 30 Slots',
    tagline: 'Maximum storage.',
    description: 'The largest vault available.',
    category: 'vault',
    price_cents: 2500,
    requires_key: null,
    grants_key: 'vault-30',
    badge: 'Max tier',
    highlights: ['30 storage slots', 'Maximum vault size', 'One-time upgrade'],
    sort_order: 4,
  },
];

export function seedProducts(db: Db): void {
  const count = (db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number }).n;
  if (count > 0) {
    // Shop items are never locked behind another purchase.
    db.prepare('UPDATE products SET requires_key = NULL WHERE requires_key IS NOT NULL').run();
    return;
  }
  const insert = db.prepare(
    `INSERT INTO products (id, name, tagline, description, category, price_cents, requires_key, grants_key, badge, highlights, sort_order, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
  );
  for (const p of SEED_PRODUCTS) {
    insert.run(
      p.id,
      p.name,
      p.tagline,
      p.description,
      p.category,
      p.price_cents,
      p.requires_key,
      p.grants_key,
      p.badge,
      JSON.stringify(p.highlights),
      p.sort_order,
    );
  }
}

function createUser(
  db: Db,
  email: string,
  username: string,
  ingameName: string,
  password: string,
  role: number,
): number {
  const result = db
    .prepare(
      'INSERT INTO users (email, username, ingame_name, steam64, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(email, username, ingameName, '', hashPassword(password), role, nowIso());
  return Number(result.lastInsertRowid);
}

export function seedAccounts(db: Db, config: AppConfig): void {
  const userCount = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
  if (userCount > 0) return;

  // Owner (8) and Co-Owner (9) have the same full admin permissions.
  createUser(
    db,
    config.seed.ownerEmail,
    config.seed.ownerUsername,
    config.seed.ownerIngame,
    config.seed.ownerPassword,
    8,
  );
  createUser(
    db,
    config.seed.coOwnerEmail,
    config.seed.coOwnerUsername,
    config.seed.coOwnerIngame,
    config.seed.coOwnerPassword,
    9,
  );
  const playerId = createUser(
    db,
    config.seed.playerEmail,
    'demo_player',
    'Demo Player',
    config.seed.playerPassword,
    0,
  );
  db.prepare('UPDATE users SET steam64 = ? WHERE id = ?').run('76561198000000001', playerId);
}

export function seedDatabase(db: Db, config: AppConfig): void {
  seedProducts(db);
  seedAccounts(db, config);
}
