import { Router } from 'express';
import type { AppConfig } from '../config.js';
import type { Db, UserRow } from '../db.js';
import { nowIso } from '../db.js';
import { ApiError, asyncRoute, bodyOf } from '../http.js';
import {
  createSession,
  destroySession,
  hashPassword,
  RateLimiter,
  requireAuth,
  clientIp,
  verifyPassword,
} from '../security.js';
import { getOwnedKeys } from '../services/catalog.js';
import {
  validateEmail,
  validateIngameName,
  validatePassword,
  validateUsername,
} from '../validation.js';

export interface MeResponse {
  user: {
    id: number;
    email: string;
    username: string;
    ingame_name: string;
    steam64: string;
    role: number;
    created_at: string;
  };
}

export function toMeUser(row: UserRow) {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    ingame_name: row.ingame_name,
    steam64: row.steam64,
    role: row.role,
    created_at: row.created_at,
  };
}

export function createAuthRoutes(db: Db, config: AppConfig): Router {
  const router = Router();
  const loginLimiter = new RateLimiter(10, 5 * 60 * 1000);
  const registerLimiter = new RateLimiter(30, 60 * 60 * 1000);

  router.post(
    '/register',
    asyncRoute((req, res) => {
      if (!registerLimiter.consume(clientIp(req))) {
        throw new ApiError(429, 'Too many sign-up attempts. Please try again later.');
      }
      const body = bodyOf(req);
      const email = String(body.email ?? '').trim().toLowerCase();
      const username = String(body.username ?? '').trim();
      const password = String(body.password ?? '');
      const ingameName = String(body.ingame_name ?? '').trim();

      const fields: Record<string, string> = {};
      const emailErr = validateEmail(email);
      const usernameErr = validateUsername(username);
      const passwordErr = validatePassword(password);
      const ingameErr = validateIngameName(ingameName);
      if (emailErr) fields.email = emailErr;
      if (usernameErr) fields.username = usernameErr;
      if (passwordErr) fields.password = passwordErr;
      if (ingameErr) fields.ingame_name = ingameErr;
      if (Object.keys(fields).length > 0) {
        throw new ApiError(400, 'Please fix the highlighted fields.', fields);
      }

      const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existingEmail) {
        throw new ApiError(409, 'An account with that email already exists.', {
          email: 'This email is already registered.',
        });
      }
      const existingUsername = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existingUsername) {
        throw new ApiError(409, 'That username is already taken.', {
          username: 'That username is already taken.',
        });
      }

      const result = db
        .prepare(
          'INSERT INTO users (email, username, ingame_name, steam64, password_hash, role, created_at) VALUES (?, ?, ?, \'\', ?, 0, ?)',
        )
        .run(email, username, ingameName, hashPassword(password), nowIso());
      const userId = Number(result.lastInsertRowid);
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
      createSession(db, config, res, userId);
      res.status(201).json({ user: toMeUser(user), owned_items: [] });
    }),
  );

  router.post(
    '/login',
    asyncRoute((req, res) => {
      const body = bodyOf(req);
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      const limiterKey = `${clientIp(req)}|${email}`;
      if (!loginLimiter.consume(limiterKey)) {
        throw new ApiError(429, 'Too many sign-in attempts. Wait a few minutes and try again.');
      }
      if (!email || !password) {
        throw new ApiError(400, 'Enter your email and password.');
      }
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
      // Always answer with the same message to avoid revealing which part was wrong.
      if (!user || !verifyPassword(password, user.password_hash)) {
        throw new ApiError(401, 'Incorrect email or password.');
      }
      createSession(db, config, res, user.id);
      res.json({ user: toMeUser(user), owned_items: getOwnedKeys(db, user.id) });
    }),
  );

  router.post(
    '/logout',
    asyncRoute((req, res) => {
      destroySession(db, config, req, res);
      res.json({ ok: true });
    }),
  );

  router.get(
    '/me',
    requireAuth,
    asyncRoute((req, res) => {
      const user = req.user as UserRow;
      res.json({ user: toMeUser(user), owned_items: getOwnedKeys(db, user.id) });
    }),
  );

  return router;
}
