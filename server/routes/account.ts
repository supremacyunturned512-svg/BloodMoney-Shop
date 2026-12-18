import { Router } from 'express';
import type { AppConfig } from '../config.js';
import type { Db, GiftCodeRow, SuggestionRow, UserRow } from '../db.js';
import { nowIso } from '../db.js';
import { ApiError, asyncRoute, bodyOf } from '../http.js';
import {
  clientIp,
  createSession,
  hashPassword,
  RateLimiter,
  requireAuth,
  verifyPassword,
} from '../security.js';
import { getOwnedItems, getOwnedKeys, getProduct, grantItem } from '../services/catalog.js';
import { listOwnOrders } from '../services/orders.js';
import {
  SUGGESTION_TYPES,
  validateFeedbackText,
  validateIngameName,
  validateNotes,
  validatePassword,
  validateSteam64,
} from '../validation.js';
import { toMeUser } from './auth.js';

export function createAccountRoutes(db: Db, config: AppConfig): Router {
  const router = Router();
  const redeemLimiter = new RateLimiter(10, 10 * 60 * 1000);
  const feedbackLimiter = new RateLimiter(10, 10 * 60 * 1000);

  router.use(requireAuth);

  router.get(
    '/',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      res.json({ user: toMeUser(user), owned_items: getOwnedKeys(db, user.id), items: getOwnedItems(db, user.id) });
    }),
  );

  router.patch(
    '/profile',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      const body = bodyOf(req);
      const fields: Record<string, string> = {};
      let ingameName = user.ingame_name;
      let steam64 = user.steam64;

      if (body.ingame_name !== undefined) {
        ingameName = String(body.ingame_name ?? '').trim();
        const err = validateIngameName(ingameName);
        if (err) fields.ingame_name = err;
      }
      if (body.steam64 !== undefined) {
        steam64 = String(body.steam64 ?? '').trim();
        const err = validateSteam64(steam64);
        if (err) fields.steam64 = err;
      }
      if (Object.keys(fields).length > 0) {
        throw new ApiError(400, 'Please fix the highlighted fields.', fields);
      }

      db.prepare('UPDATE users SET ingame_name = ?, steam64 = ? WHERE id = ?').run(ingameName, steam64, user.id);
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
      res.json({ user: toMeUser(updated), owned_items: getOwnedKeys(db, user.id) });
    }),
  );

  router.post(
    '/password',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      const body = bodyOf(req);
      const current = String(body.current_password ?? '');
      const next = String(body.new_password ?? '');
      const fields: Record<string, string> = {};

      if (!current || !verifyPassword(current, user.password_hash)) {
        fields.current_password = 'Current password is incorrect.';
      }
      const nextErr = validatePassword(next);
      if (nextErr) fields.new_password = nextErr;
      if (current && next && current === next) {
        fields.new_password = 'Choose a password that is different from your current one.';
      }
      if (Object.keys(fields).length > 0) {
        throw new ApiError(400, 'Please fix the highlighted fields.', fields);
      }

      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), user.id);
      // Sign out every existing session (including other devices), then start a fresh one here.
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
      createSession(db, config, res, user.id);
      res.json({ ok: true });
    }),
  );

  router.get(
    '/orders',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      res.json({ orders: listOwnOrders(db, user.id) });
    }),
  );

  router.get(
    '/suggestions',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      const rows = db
        .prepare('SELECT * FROM suggestions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
        .all(user.id) as unknown as SuggestionRow[];
      res.json({ suggestions: rows });
    }),
  );

  router.post(
    '/suggestions',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      if (!feedbackLimiter.consume(`u:${user.id}`)) {
        throw new ApiError(429, 'You are sending feedback too quickly. Try again in a few minutes.');
      }
      const body = bodyOf(req);
      const type = String(body.type ?? 'suggestion');
      const text = String(body.text ?? '').trim();
      if (!(SUGGESTION_TYPES as readonly string[]).includes(type)) {
        throw new ApiError(400, 'Choose a valid feedback type.', { type: 'Choose a valid feedback type.' });
      }
      const err = validateFeedbackText(text);
      if (err) throw new ApiError(400, err, { text: err });

      const result = db
        .prepare('INSERT INTO suggestions (user_id, username, type, text, status, created_at) VALUES (?, ?, ?, ?, \'Pending\', ?)')
        .run(user.id, user.username, type, text, nowIso());
      const row = db.prepare('SELECT * FROM suggestions WHERE id = ?').get(Number(result.lastInsertRowid)) as unknown as SuggestionRow;
      res.status(201).json({ suggestion: row });
    }),
  );

  router.post(
    '/gift-codes/redeem',
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      if (!redeemLimiter.consume(`u:${user.id}|${clientIp(req)}`)) {
        throw new ApiError(429, 'Too many code attempts. Please wait a few minutes and try again.');
      }
      const body = bodyOf(req);
      const code = String(body.code ?? '').trim().toUpperCase();
      if (!code) throw new ApiError(400, 'Enter a gift code.', { code: 'Enter a gift code.' });
      if (code.length > 40) throw new ApiError(400, 'That code is not valid.', { code: 'That code is not valid.' });

      const row = db.prepare('SELECT * FROM gift_codes WHERE code = ?').get(code) as GiftCodeRow | undefined;
      if (!row) throw new ApiError(404, 'That code is not valid.', { code: 'That code is not valid.' });
      if (row.used_at) throw new ApiError(409, 'That code has already been used.', { code: 'That code has already been used.' });

      const product = getProduct(db, row.item_key);
      if (!product) throw new ApiError(400, 'That code is not valid.', { code: 'That code is not valid.' });
      const owned = getOwnedKeys(db, user.id);
      if (owned.includes(product.grants_key)) {
        throw new ApiError(409, `You already own ${product.name}.`, { code: `You already own ${product.name}.` });
      }

      db.exec('BEGIN');
      try {
        db.prepare('UPDATE gift_codes SET used_by = ?, used_by_username = ?, used_at = ? WHERE id = ? AND used_at IS NULL').run(
          user.id,
          user.username,
          nowIso(),
          row.id,
        );
        grantItem(db, user.id, product.grants_key, 'gift_code');
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }

      res.json({
        ok: true,
        message: `${product.name} has been added to your account.`,
        item: { key: product.grants_key, name: product.name },
        owned_items: getOwnedKeys(db, user.id),
      });
    }),
  );

  void validateNotes;

  return router;
}
