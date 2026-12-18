import type { Db, OrderRow, UserRow } from '../db.js';
import { nowIso } from '../db.js';
import { ApiError, badRequest } from '../http.js';
import { randomCode } from '../security.js';
import {
  DONATION_MAX_CENTS,
  DONATION_MIN_CENTS,
  MAX_CART_LINES,
  STEAM64_RE,
  validateNotes,
  validateSteam64,
} from '../validation.js';
import { getOwnedKeys, getProduct, grantItem } from './catalog.js';

export interface OrderItem {
  kind: 'product' | 'donation';
  key: string | null;
  name: string;
  price_cents: number;
  grants_key?: string | null;
}

export interface PublicOrder {
  code: string;
  is_gift: boolean;
  steam64: string;
  gift_steam64: string;
  items: OrderItem[];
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
  buyer?: { id: number; username: string; email?: string; ingame_name?: string };
}

export function parseOrderItems(json: string): OrderItem[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object')
      .map((item) => ({
        kind: item.kind === 'donation' ? 'donation' : 'product',
        key: typeof item.key === 'string' ? item.key : null,
        name: typeof item.name === 'string' ? item.name : 'Item',
        price_cents: Number(item.price_cents) || 0,
        grants_key: typeof item.grants_key === 'string' ? item.grants_key : null,
      }));
  } catch {
    return [];
  }
}

export function serializeOrder(row: OrderRow, buyer?: PublicOrder['buyer']): PublicOrder {
  return {
    code: row.code,
    is_gift: row.is_gift === 1,
    steam64: row.steam64,
    gift_steam64: row.gift_steam64,
    items: parseOrderItems(row.items_json),
    total_cents: row.total_cents,
    payment_method: row.payment_method,
    payment_status: row.payment_status,
    order_status: row.order_status,
    delivery_status: row.delivery_status,
    notes: row.notes,
    admin_notes: row.admin_notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    completed_at: row.completed_at,
    ...(buyer ? { buyer } : {}),
  };
}

interface CreateOrderInput {
  items?: unknown;
  is_gift?: unknown;
  gift_steam64?: unknown;
  notes?: unknown;
}

function uniqueOrderCode(db: Db): string {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = 'BM-' + randomCode(8);
    const exists = db.prepare('SELECT 1 AS x FROM orders WHERE code = ?').get(code);
    if (!exists) return code;
  }
  throw new ApiError(500, 'Could not create an order code. Please try again.');
}

export function createOrder(db: Db, user: UserRow, rawInput: unknown): PublicOrder {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    throw badRequest('Invalid order request.');
  }
  const input = rawInput as CreateOrderInput;
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw badRequest('Your cart is empty.');
  }
  if (input.items.length > MAX_CART_LINES) {
    throw badRequest(`An order can contain at most ${MAX_CART_LINES} items.`);
  }

  const isGift = input.is_gift === true;
  const giftSteam64 = isGift ? String(input.gift_steam64 ?? '').trim() : '';
  if (isGift) {
    const steamError = validateSteam64(giftSteam64);
    if (!giftSteam64) throw badRequest('Enter the recipient’s Steam64 ID.', { gift_steam64: 'Steam64 ID is required for a gift.' });
    if (steamError) throw badRequest(steamError, { gift_steam64: steamError });
  }

  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
  const notesError = validateNotes(notes);
  if (notesError) throw badRequest(notesError, { notes: notesError });

  // For gifts, ownership is checked against the recipient when an account exists.
  // Shop items have no prerequisite locks: every item can be bought on its own.
  const recipient = isGift
    ? (db.prepare('SELECT * FROM users WHERE steam64 = ? AND steam64 <> \'\'').get(giftSteam64) as UserRow | undefined)
    : user;
  const targetUser = recipient ?? null;
  const targetOwned = targetUser ? new Set(getOwnedKeys(db, targetUser.id)) : null;

  const seenProducts = new Set<string>();
  const items: OrderItem[] = [];

  for (const rawItem of input.items) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      throw badRequest('Invalid item in cart.');
    }
    const item = rawItem as Record<string, unknown>;
    const kind = item.kind;

    if (kind === 'donation') {
      const amount = item.amount_cents;
      if (typeof amount !== 'number' || !Number.isInteger(amount)) {
        throw badRequest('Enter a valid donation amount.');
      }
      if (amount < DONATION_MIN_CENTS || amount > DONATION_MAX_CENTS) {
        throw badRequest(
          `Donations must be between $${DONATION_MIN_CENTS / 100} and $${DONATION_MAX_CENTS / 100}.`,
        );
      }
      items.push({ kind: 'donation', key: null, name: 'Donation', price_cents: amount, grants_key: null });
      continue;
    }

    if (kind !== 'product' || typeof item.key !== 'string') {
      throw badRequest('Invalid item in cart.');
    }
    const key = item.key;
    if (seenProducts.has(key)) {
      throw badRequest('Your cart contains the same item twice.');
    }
    seenProducts.add(key);

    const product = getProduct(db, key);
    if (!product || product.active !== 1) {
      throw badRequest('One of your items is no longer available. Remove it from your cart and try again.');
    }
    if (product.locked === 1) {
      throw badRequest('One of your items is currently locked and cannot be purchased.');
    }

    if (targetOwned) {
      if (targetOwned.has(product.grants_key)) {
        throw badRequest(
          isGift ? `The recipient already owns ${product.name}.` : `You already own ${product.name}.`,
        );
      }
    }

    items.push({
      kind: 'product',
      key: product.id,
      name: product.name,
      price_cents: product.price_cents,
      grants_key: product.grants_key,
    });
  }

  const total = items.reduce((sum, item) => sum + item.price_cents, 0);
  if (total <= 0) throw badRequest('Your cart is empty.');

  const code = uniqueOrderCode(db);
  const now = nowIso();
  db.prepare(
    `INSERT INTO orders (code, user_id, is_gift, steam64, gift_steam64, items_json, total_cents, payment_method,
       payment_status, order_status, delivery_status, notes, admin_notes, created_at, updated_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', 'Awaiting Payment', 'Pending', 'Queued', ?, '', ?, ?, NULL)`,
  ).run(
    code,
    user.id,
    isGift ? 1 : 0,
    isGift ? '' : user.steam64,
    giftSteam64,
    JSON.stringify(items),
    total,
    notes,
    now,
    now,
  );

  const row = db.prepare('SELECT * FROM orders WHERE code = ?').get(code) as unknown as OrderRow;
  return serializeOrder(row);
}

export function getOrderRow(db: Db, code: string): OrderRow | undefined {
  return db.prepare('SELECT * FROM orders WHERE code = ?').get(code) as OrderRow | undefined;
}

export function listOwnOrders(db: Db, userId: number): PublicOrder[] {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100')
    .all(userId) as unknown as OrderRow[];
  return rows.map((row) => ({ ...serializeOrder(row), admin_notes: '' }));
}

export function listOrdersForAdmin(
  db: Db,
  filters: { search?: string; status?: string },
): PublicOrder[] {
  const where: string[] = [];
  const params: Array<string | number> = [];

  const allowedStatuses = ['Pending', 'Processing', 'Completed', 'Failed', 'Refunded'];
  if (filters.status && allowedStatuses.includes(filters.status)) {
    where.push('o.order_status = ?');
    params.push(filters.status);
  }
  if (filters.search && filters.search.trim()) {
    const term = `%${filters.search.trim().replace(/[%_]/g, '')}%`;
    where.push('(o.code LIKE ? OR u.username LIKE ? OR u.email LIKE ? OR o.steam64 LIKE ? OR o.gift_steam64 LIKE ?)');
    params.push(term, term, term, term, term);
  }

  const sql = `SELECT o.*, u.username AS buyer_username, u.email AS buyer_email, u.ingame_name AS buyer_ingame
    FROM orders o JOIN users u ON u.id = o.user_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY o.created_at DESC, o.id DESC LIMIT 200`;

  const rows = db.prepare(sql).all(...params) as unknown as Array<
    OrderRow & { buyer_username: string; buyer_email: string; buyer_ingame: string }
  >;
  return rows.map((row) =>
    serializeOrder(row, {
      id: row.user_id,
      username: row.buyer_username,
      email: row.buyer_email,
      ingame_name: row.buyer_ingame,
    }),
  );
}

export function getOrderWithBuyer(db: Db, code: string): PublicOrder | undefined {
  const row = db
    .prepare(
      `SELECT o.*, u.username AS buyer_username, u.email AS buyer_email, u.ingame_name AS buyer_ingame
       FROM orders o JOIN users u ON u.id = o.user_id WHERE o.code = ?`,
    )
    .get(code) as
    | (OrderRow & { buyer_username: string; buyer_email: string; buyer_ingame: string })
    | undefined;
  if (!row) return undefined;
  return serializeOrder(row, {
    id: row.user_id,
    username: row.buyer_username,
    email: row.buyer_email,
    ingame_name: row.buyer_ingame,
  });
}

export const ORDER_ACTIONS = ['confirm_payment', 'processing', 'complete', 'fail', 'refund', 'reopen'] as const;
export type OrderAction = (typeof ORDER_ACTIONS)[number];

export function applyOrderAction(
  db: Db,
  code: string,
  action: OrderAction,
  adminNotesRaw?: string,
): PublicOrder {
  const order = getOrderRow(db, code);
  if (!order) throw new ApiError(404, 'Order not found.');

  let adminNotes = order.admin_notes;
  if (typeof adminNotesRaw === 'string') {
    const trimmed = adminNotesRaw.trim();
    const noteError = validateNotes(trimmed);
    if (noteError) throw badRequest(noteError, { admin_notes: noteError });
    adminNotes = trimmed;
  }

  const now = nowIso();
  let paymentStatus = order.payment_status;
  let orderStatus = order.order_status;
  let deliveryStatus = order.delivery_status;
  let completedAt = order.completed_at;
  const appendNote = (line: string) => {
    adminNotes = adminNotes ? `${adminNotes}\n${line}` : line;
  };

  switch (action) {
    case 'confirm_payment': {
      if (order.payment_status !== 'Awaiting Payment') {
        throw new ApiError(409, `Payment is already recorded as “${order.payment_status}”.`);
      }
      if (order.order_status !== 'Pending' && order.order_status !== 'Failed') {
        throw new ApiError(409, `Cannot confirm payment for a ${order.order_status.toLowerCase()} order.`);
      }
      paymentStatus = 'Paid';
      orderStatus = 'Processing';
      deliveryStatus = 'Queued';
      break;
    }
    case 'processing': {
      if (order.payment_status !== 'Paid') {
        throw new ApiError(409, 'Confirm the payment before marking this order as processing.');
      }
      if (order.order_status !== 'Pending' && order.order_status !== 'Processing') {
        throw new ApiError(409, `Cannot mark a ${order.order_status.toLowerCase()} order as processing.`);
      }
      orderStatus = 'Processing';
      break;
    }
    case 'complete': {
      if (order.order_status === 'Completed') {
        throw new ApiError(409, 'This order is already completed.');
      }
      if (order.payment_status !== 'Paid') {
        throw new ApiError(409, 'Confirm the payment before completing this order.');
      }
      if (order.order_status !== 'Pending' && order.order_status !== 'Processing') {
        throw new ApiError(409, `Cannot complete a ${order.order_status.toLowerCase()} order.`);
      }

      const items = parseOrderItems(order.items_json).filter((item) => item.kind === 'product');
      let delivery = 'Delivered';

      if (order.is_gift === 1) {
        const recipient = db
          .prepare("SELECT * FROM users WHERE steam64 = ? AND steam64 <> ''")
          .get(order.gift_steam64) as UserRow | undefined;
        if (!recipient) {
          delivery = 'Manual Required';
          appendNote(
            `[Auto] No account is linked to Steam64 ${order.gift_steam64}. Deliver these items manually in-game.`,
          );
        } else {
          for (const item of items) {
            if (item.grants_key) grantItem(db, recipient.id, item.grants_key, 'order');
          }
        }
      } else {
        for (const item of items) {
          if (item.grants_key) grantItem(db, order.user_id, item.grants_key, 'order');
        }
      }

      orderStatus = 'Completed';
      deliveryStatus = delivery;
      completedAt = now;
      break;
    }
    case 'fail': {
      if (order.order_status !== 'Pending' && order.order_status !== 'Processing') {
        throw new ApiError(409, `Only pending or processing orders can be marked failed.`);
      }
      orderStatus = 'Failed';
      deliveryStatus = 'Failed';
      break;
    }
    case 'refund': {
      if (order.payment_status !== 'Paid') {
        throw new ApiError(409, 'Only paid orders can be refunded.');
      }
      if (order.order_status === 'Refunded') {
        throw new ApiError(409, 'This order is already refunded.');
      }
      paymentStatus = 'Refunded';
      orderStatus = 'Refunded';
      break;
    }
    case 'reopen': {
      if (order.order_status !== 'Failed') {
        throw new ApiError(409, 'Only failed orders can be reopened.');
      }
      orderStatus = 'Pending';
      deliveryStatus = 'Queued';
      break;
    }
    default:
      throw badRequest('Unknown order action.');
  }

  db.prepare(
    `UPDATE orders SET payment_status = ?, order_status = ?, delivery_status = ?, admin_notes = ?,
       updated_at = ?, completed_at = ? WHERE code = ?`,
  ).run(paymentStatus, orderStatus, deliveryStatus, adminNotes, now, completedAt, code);

  const updated = db
    .prepare(
      `SELECT o.*, u.username AS buyer_username, u.email AS buyer_email, u.ingame_name AS buyer_ingame
       FROM orders o JOIN users u ON u.id = o.user_id WHERE o.code = ?`,
    )
    .get(code) as unknown as OrderRow & { buyer_username: string; buyer_email: string; buyer_ingame: string };
  return serializeOrder(updated, {
    id: updated.user_id,
    username: updated.buyer_username,
    email: updated.buyer_email,
    ingame_name: updated.buyer_ingame,
  });
}

export function getAdminStats(db: Db): {
  orders: number;
  revenue_cents: number;
  pending: number;
  members: number;
  open_feedback: number;
} {
  const orders = (db.prepare('SELECT COUNT(*) AS n FROM orders').get() as { n: number }).n;
  const revenue = (
    db
      .prepare("SELECT COALESCE(SUM(total_cents), 0) AS total FROM orders WHERE order_status = 'Completed' AND payment_status = 'Paid'")
      .get() as { total: number }
  ).total;
  const pending = (db.prepare("SELECT COUNT(*) AS n FROM orders WHERE order_status = 'Pending'").get() as { n: number }).n;
  const members = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
  const openFeedback = (
    db.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE status = 'Pending'").get() as { n: number }
  ).n;
  return { orders, revenue_cents: revenue, pending, members, open_feedback: openFeedback };
}
