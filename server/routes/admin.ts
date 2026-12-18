import { Router } from 'express';
import type { Db, GiftCodeRow, ProductRow, SuggestionRow, UserRow } from '../db.js';
import { nowIso } from '../db.js';
import { ApiError, asyncRoute, bodyOf } from '../http.js';
import { randomCode, requireRole } from '../security.js';
import { getProduct, listAllProducts, parseProduct } from '../services/catalog.js';
import {
  applyOrderAction,
  ORDER_ACTIONS,
  type OrderAction,
  getAdminStats,
  getOrderWithBuyer,
  listOrdersForAdmin,
} from '../services/orders.js';
import {
  ALLOWED_ROLES,
  MAX_PRODUCT_PRICE_CENTS,
  STAFF_MIN_ROLE,
  SUGGESTION_STATUSES,
  SUPER_ADMIN_ROLE,
} from '../validation.js';

function adminUser(row: UserRow & { owned_count?: number; orders_count?: number; spent_cents?: number }) {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    ingame_name: row.ingame_name,
    steam64: row.steam64,
    role: row.role,
    created_at: row.created_at,
    owned_count: row.owned_count ?? 0,
    orders_count: row.orders_count ?? 0,
    spent_cents: row.spent_cents ?? 0,
  };
}

export function createAdminRoutes(db: Db): Router {
  const router = Router();
  const staff = requireRole(STAFF_MIN_ROLE);
  const superAdmin = requireRole(SUPER_ADMIN_ROLE);

  router.use(staff);

  router.get(
    '/stats',
    asyncRoute((_req, res) => {
      res.json(getAdminStats(db));
    }),
  );

  // ---------- Orders ----------

  router.get(
    '/orders',
    asyncRoute((req, res) => {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const status = typeof req.query.status === 'string' ? req.query.status : '';
      res.json({ orders: listOrdersForAdmin(db, { search, status }) });
    }),
  );

  router.get(
    '/orders/:code',
    asyncRoute((req, res) => {
      const order = getOrderWithBuyer(db, String(req.params.code));
      if (!order) throw new ApiError(404, 'Order not found.');
      res.json({ order });
    }),
  );

  router.patch(
    '/orders/:code',
    asyncRoute((req, res) => {
      const body = bodyOf(req);
      const action = String(body.action ?? '');
      if (!(ORDER_ACTIONS as readonly string[]).includes(action)) {
        throw new ApiError(400, 'Unknown order action.');
      }
      const adminNotes = typeof body.admin_notes === 'string' ? body.admin_notes : undefined;
      const order = applyOrderAction(db, String(req.params.code), action as OrderAction, adminNotes);
      res.json({ order });
    }),
  );

  // ---------- Suggestions ----------

  router.get(
    '/suggestions',
    asyncRoute((_req, res) => {
      const rows = db
        .prepare('SELECT * FROM suggestions ORDER BY created_at DESC, id DESC LIMIT 200')
        .all() as unknown as SuggestionRow[];
      res.json({ suggestions: rows });
    }),
  );

  router.patch(
    '/suggestions/:id',
    asyncRoute((req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'Feedback not found.');
      const status = String(bodyOf(req).status ?? '');
      if (!(SUGGESTION_STATUSES as readonly string[]).includes(status)) {
        throw new ApiError(400, 'Choose a valid feedback status.');
      }
      const existing = db.prepare('SELECT * FROM suggestions WHERE id = ?').get(id) as SuggestionRow | undefined;
      if (!existing) throw new ApiError(404, 'Feedback not found.');
      db.prepare('UPDATE suggestions SET status = ? WHERE id = ?').run(status, id);
      const row = db.prepare('SELECT * FROM suggestions WHERE id = ?').get(id) as unknown as SuggestionRow;
      res.json({ suggestion: row });
    }),
  );

  // ---------- Gift codes ----------

  router.get(
    '/gift-codes',
    asyncRoute((_req, res) => {
      const rows = db
        .prepare(
          `SELECT g.*, COALESCE(p.name, g.item_key) AS item_name
           FROM gift_codes g LEFT JOIN products p ON p.id = g.item_key
           ORDER BY g.created_at DESC, g.id DESC LIMIT 200`,
        )
        .all() as unknown as Array<GiftCodeRow & { item_name: string }>;
      res.json({ giftCodes: rows });
    }),
  );

  router.post(
    '/gift-codes',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      const body = bodyOf(req);
      const productId = String(body.product_id ?? '');
      const countRaw = body.count === undefined ? 1 : Number(body.count);
      if (!Number.isInteger(countRaw) || countRaw < 1 || countRaw > 10) {
        throw new ApiError(400, 'Create between 1 and 10 codes at a time.');
      }
      const product = getProduct(db, productId);
      if (!product) throw new ApiError(400, 'Choose a valid product.');

      const created: string[] = [];
      const insert = db.prepare(
        'INSERT INTO gift_codes (code, item_key, created_by, created_at) VALUES (?, ?, ?, ?)',
      );
      for (let i = 0; i < countRaw; i += 1) {
        let code = '';
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const candidate = `BMRP-${randomCode(4)}-${randomCode(4)}`;
          const exists = db.prepare('SELECT 1 AS x FROM gift_codes WHERE code = ?').get(candidate);
          if (!exists) {
            code = candidate;
            break;
          }
        }
        if (!code) throw new ApiError(500, 'Could not generate a unique code. Try again.');
        insert.run(code, product.id, user.id, nowIso());
        created.push(code);
      }
      res.status(201).json({ codes: created });
    }),
  );

  router.delete(
    '/gift-codes/:id',
    asyncRoute((req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'Gift code not found.');
      const row = db.prepare('SELECT * FROM gift_codes WHERE id = ?').get(id) as GiftCodeRow | undefined;
      if (!row) throw new ApiError(404, 'Gift code not found.');
      if (row.used_at) throw new ApiError(409, 'Used codes cannot be deleted.');
      db.prepare('DELETE FROM gift_codes WHERE id = ?').run(id);
      res.json({ ok: true });
    }),
  );

  // ---------- Products (super admin) ----------

  router.get(
    '/products',
    superAdmin,
    asyncRoute((_req, res) => {
      res.json({ products: listAllProducts(db) });
    }),
  );

  router.patch(
    '/products/:id',
    superAdmin,
    asyncRoute((req, res) => {
      const product = getProduct(db, String(req.params.id));
      if (!product) throw new ApiError(404, 'Product not found.');
      const body = bodyOf(req);
      const fields: Record<string, string> = {};

      let name = product.name;
      let description = product.description;
      let priceCents = product.price_cents;
      let active = product.active;
      let locked = product.locked;

      if (body.name !== undefined) {
        name = String(body.name ?? '').trim();
        if (!name || name.length > 60) fields.name = 'Name must be 1–60 characters.';
      }
      if (body.description !== undefined) {
        description = String(body.description ?? '').trim();
        if (description.length > 300) fields.description = 'Description must be 300 characters or fewer.';
      }
      if (body.price_cents !== undefined) {
        const value = Number(body.price_cents);
        if (!Number.isInteger(value) || value < 1 || value > MAX_PRODUCT_PRICE_CENTS) {
          fields.price_cents = `Price must be between $0.01 and $${MAX_PRODUCT_PRICE_CENTS / 100}.`;
        } else {
          priceCents = value;
        }
      }
      if (body.active !== undefined) {
        if (typeof body.active !== 'boolean') fields.active = 'Active must be true or false.';
        else active = body.active ? 1 : 0;
      }
      if (body.locked !== undefined) {
        if (typeof body.locked !== 'boolean') fields.locked = 'Locked must be true or false.';
        else locked = body.locked ? 1 : 0;
      }
      if (Object.keys(fields).length > 0) {
        throw new ApiError(400, 'Please fix the highlighted fields.', fields);
      }

      db.prepare('UPDATE products SET name = ?, description = ?, price_cents = ?, active = ?, locked = ? WHERE id = ?').run(
        name,
        description,
        priceCents,
        active,
        locked,
        product.id,
      );
      const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(product.id) as unknown as ProductRow;
      res.json({ product: parseProduct(updated) });
    }),
  );

  // ---------- Users (super admin) ----------

  router.get(
    '/users',
    superAdmin,
    asyncRoute((_req, res) => {
      const rows = db
        .prepare(
          `SELECT u.*,
             (SELECT COUNT(*) FROM user_items ui WHERE ui.user_id = u.id) AS owned_count,
             (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
             (SELECT COALESCE(SUM(o.total_cents), 0) FROM orders o WHERE o.user_id = u.id AND o.payment_status = 'Paid') AS spent_cents
           FROM users u ORDER BY u.created_at DESC, u.id DESC LIMIT 500`,
        )
        .all() as unknown as Array<UserRow & { owned_count: number; orders_count: number; spent_cents: number }>;
      res.json({ users: rows.map(adminUser) });
    }),
  );

  router.patch(
    '/users/:id/role',
    superAdmin,
    asyncRoute((req, res) => {
      const actor = req.user as UserRow;
      const targetId = Number(req.params.id);
      if (!Number.isInteger(targetId) || targetId <= 0) throw new ApiError(404, 'User not found.');
      const role = Number(bodyOf(req).role);
      if (!Number.isInteger(role) || !ALLOWED_ROLES.includes(role)) {
        throw new ApiError(400, 'Choose a valid role.');
      }
      const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as UserRow | undefined;
      if (!target) throw new ApiError(404, 'User not found.');
      if (target.id === actor.id) {
        throw new ApiError(400, 'You cannot change your own role.');
      }
      if (target.role >= SUPER_ADMIN_ROLE && role < SUPER_ADMIN_ROLE) {
        const superCount = (
          db.prepare('SELECT COUNT(*) AS n FROM users WHERE role >= ?').get(SUPER_ADMIN_ROLE) as { n: number }
        ).n;
        if (superCount <= 1) {
          throw new ApiError(409, 'At least one Owner account must remain.');
        }
      }
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
      const updated = db
        .prepare(
          `SELECT u.*,
             (SELECT COUNT(*) FROM user_items ui WHERE ui.user_id = u.id) AS owned_count,
             (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
             (SELECT COALESCE(SUM(o.total_cents), 0) FROM orders o WHERE o.user_id = u.id AND o.payment_status = 'Paid') AS spent_cents
           FROM users u WHERE u.id = ?`,
        )
        .get(targetId) as unknown as UserRow & { owned_count: number; orders_count: number; spent_cents: number };
      res.json({ user: adminUser(updated) });
    }),
  );

  return router;
}
