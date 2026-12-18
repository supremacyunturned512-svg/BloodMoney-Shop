# ARCHITECTURE.md — Technical Architecture

## 1. Overview

A single repository with two clearly separated parts:

```
Browser (React SPA)  ── /api/* (JSON, HttpOnly cookie) ──  Node.js API (Express)  ──  SQLite (node:sqlite)
```

- No database credentials or secrets in frontend code. The browser only calls same-origin `/api/*`.
- In development, Vite (`127.0.0.1:5173`) proxies `/api` to the API server (`127.0.0.1:8787`).
- In production, the API server also serves the built frontend from `dist/` (with SPA fallback) on one origin.

### Why this stack

| Choice | Reason |
|---|---|
| React 19 + TypeScript + Vite | Same proven frontend base as the original, current versions, fast builds. |
| Express 5 + `node:sqlite` | Real server-side auth, validation, authorization, and relational data without external accounts or keys. Node 26 ships `node:sqlite`, so no native build step. The old Supabase design trusted the browser; this design does not. |
| SQLite file | Zero-setup, transactional, easy backup. Can move to Postgres later; all SQL lives in server services. |
| Scrypt + hashed session tokens | Built-in `node:crypto`; no password or token stored in plaintext. |
| Cart in `localStorage` | Shopping carts are UI state; the server only trusts product keys and recomputes all prices. |
| No UI framework | Hand-built design system with CSS custom properties keeps the bundle small and the design consistent. |

## 2. Folder structure

```
bloodmoney-shop/
├── docs deliverables (RESEARCH.md, FEATURES.md, DESIGN.md, ARCHITECTURE.md, IMPLEMENTATION.md, TESTING.md)
├── README.md
├── .env.example
├── index.html
├── package.json
├── tsconfig.json               # frontend
├── tsconfig.server.json        # backend → server-dist/
├── vite.config.ts
├── public/
│   ├── favicon.svg
│   └── images/hero.jpg
├── server/
│   ├── index.ts                # entry: env, DB, app, listen
│   ├── app.ts                  # createApp({ db, ... }) factory (testable)
│   ├── config.ts               # env parsing, defaults
│   ├── db.ts                   # open DB, PRAGMA, schema creation
│   ├── seed.ts                 # products + first-run accounts + optional demo data
│   ├── security.ts             # password hashing, tokens, sessions, rate limit, middleware
│   ├── validation.ts           # input validators and shared constants
│   ├── http.ts                 # ApiError, asyncHandler, response helpers
│   ├── services/
│   │   ├── catalog.ts          # product queries, ownership, prerequisites
│   │   ├── orders.ts           # create order, list, get, admin transitions, fulfilment
│   │   └── supporters.ts       # leaderboard derived from paid completed orders
│   ├── routes/
│   │   ├── auth.ts
│   │   ├── account.ts
│   │   ├── catalog.ts
│   │   ├── orders.ts
│   │   ├── suggestions.ts
│   │   ├── gift-codes.ts
│   │   └── admin.ts
│   └── tests/api.test.ts       # node:test API integration suite (temp DB)
└── src/
    ├── main.tsx
    ├── App.tsx                 # routes
    ├── lib/
    │   ├── api.ts              # typed fetch wrapper
    │   ├── types.ts            # shared API types
    │   ├── format.ts           # currency, dates, status helpers
    │   └── validation.ts       # client-side field rules
    ├── context/
    │   ├── AuthContext.tsx
    │   ├── CartContext.tsx
    │   └── ToastContext.tsx
    ├── hooks/
    │   └── useReveal.ts
    ├── components/
    │   ├── Layout.tsx, Header.tsx, Footer.tsx, Logo.tsx
    │   ├── CartDrawer.tsx, ToastViewport.tsx, Modal.tsx
    │   ├── ProductCard.tsx, StatusPill.tsx, PageHeader.tsx
    │   ├── Field.tsx, ProtectedRoute.tsx, Spinner.tsx
    │   └── Reveal.tsx
    ├── pages/
    │   ├── Home.tsx, Shop.tsx, About.tsx, Staff.tsx, Rules.tsx
    │   ├── GettingStarted.tsx, Login.tsx, Register.tsx
    │   ├── Checkout.tsx, Account.tsx, OrderDetail.tsx, Admin.tsx, NotFound.tsx
    ├── data/
    │   └── content.ts          # static community content (staff, rules, steps, site config)
    └── styles/
        ├── tokens.css, base.css, components.css, layout.css, pages.css
```

## 3. Data model (SQLite)

All money is stored as integer cents. All timestamps are ISO-8601 UTC strings.

### `users`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK AUTOINCREMENT | |
| email | TEXT NOT NULL UNIQUE (COLLATE NOCASE) | lowercased before insert |
| username | TEXT NOT NULL UNIQUE (COLLATE NOCASE) | 3–20 `[A-Za-z0-9_]` |
| ingame_name | TEXT NOT NULL DEFAULT '' | max 32 |
| steam64 | TEXT NOT NULL DEFAULT '' | `''` or `7656119` + 10 digits |
| password_hash | TEXT NOT NULL | `scrypt$N$r$p$salt$hash` |
| role | INTEGER NOT NULL DEFAULT 0 CHECK IN (0,1,2,3,9) | 0 Player, 1 Admin, 2 Head Admin, 3 Owner, 9 Co-Owner |
| created_at | TEXT NOT NULL | |

### `sessions`
| Column | Type | Notes |
|---|---|---|
| token_hash | TEXT PK | SHA-256 of a 32-byte random token; raw token only in cookie |
| user_id | INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE | |
| expires_at | TEXT NOT NULL | 30 days; extended on use when < 15 days remain |
| created_at | TEXT NOT NULL | |

### `products`
| Column | Type | Notes |
|---|---|---|
| id | TEXT PK | e.g. `vip`, `upg-vip-vipp`, `vault-15` |
| name, tagline, description | TEXT | |
| category | TEXT CHECK IN ('ranks','upgrades','vault') | |
| price_cents | INTEGER NOT NULL CHECK (price_cents > 0) | |
| requires_key | TEXT NULL | prerequisite owned key |
| grants_key | TEXT NOT NULL | entitlement key added on fulfilment |
| badge | TEXT NULL | "Popular", "Best Value", "Max tier" |
| highlights | TEXT NOT NULL | JSON array of strings |
| sort_order | INTEGER NOT NULL DEFAULT 0 | |
| active | INTEGER NOT NULL DEFAULT 1 | |

Seed catalog (from the old site):

| id | name | category | price | requires | grants | badge |
|---|---|---|---|---|---|---|
| vip | VIP | ranks | $5 | — | vip | — |
| vip-plus | VIP+ | ranks | $10 | — | vip-plus | Popular |
| mvp | MVP | ranks | $15 | vip-plus | mvp | — |
| mvp-plus | MVP+ | ranks | $20 | mvp | mvp-plus | Best Value |
| upg-vip-vipp | VIP → VIP+ Upgrade | upgrades | $5 | vip | vip-plus | — |
| upg-vipp-mvp | VIP+ → MVP Upgrade | upgrades | $5 | vip-plus | mvp | — |
| upg-mvp-mvpp | MVP → MVP+ Upgrade | upgrades | $5 | mvp | mvp-plus | — |
| vault-15 | Vault — 15 Slots | vault | $10 | — | vault-15 | — |
| vault-20 | Vault — 20 Slots | vault | $15 | vault-15 | vault-20 | — |
| vault-25 | Vault — 25 Slots | vault | $20 | vault-20 | vault-25 | — |
| vault-30 | Vault — 30 Slots | vault | $25 | vault-25 | vault-30 | Max tier |

### `orders`
| Column | Type | Notes |
|---|---|---|
| id | INTEGER PK AUTOINCREMENT | |
| code | TEXT NOT NULL UNIQUE | `BM-` + 8 chars (CSPRNG) |
| user_id | INTEGER NOT NULL REFERENCES users(id) | buyer |
| is_gift | INTEGER NOT NULL DEFAULT 0 | |
| steam64 | TEXT NOT NULL DEFAULT '' | delivery Steam64 (buyer's at purchase time) |
| gift_steam64 | TEXT NOT NULL DEFAULT '' | |
| items_json | TEXT NOT NULL | snapshot: `[{kind:'product'|'donation', key, name, price_cents, grants_key?}]` |
| total_cents | INTEGER NOT NULL CHECK (total_cents > 0) | recalculated from DB |
| payment_method | TEXT NOT NULL DEFAULT 'manual' | |
| payment_status | TEXT NOT NULL DEFAULT 'Awaiting Payment' CHECK IN ('Awaiting Payment','Paid','Refunded') | |
| order_status | TEXT NOT NULL DEFAULT 'Pending' CHECK IN ('Pending','Processing','Completed','Failed','Refunded') | |
| delivery_status | TEXT NOT NULL DEFAULT 'Queued' CHECK IN ('Queued','Delivered','Manual Required','Failed') | |
| notes | TEXT NOT NULL DEFAULT '' | buyer note, ≤ 500 chars |
| admin_notes | TEXT NOT NULL DEFAULT '' | staff note, ≤ 500 chars |
| created_at, updated_at | TEXT NOT NULL | |
| completed_at | TEXT NULL | |

### `user_items`
| Column | Type | Notes |
|---|---|---|
| user_id | INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE | |
| item_key | TEXT NOT NULL | entitlement key (grants_key) |
| source | TEXT NOT NULL DEFAULT 'order' | `order`, `gift_code`, `admin` |
| granted_at | TEXT NOT NULL | |
| PRIMARY KEY (user_id, item_key) | | |

### `suggestions`
`id INTEGER PK`, `user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL`, `username TEXT`, `type TEXT CHECK IN ('suggestion','bug','feedback')`, `text TEXT` (5–1000 chars), `status TEXT DEFAULT 'Pending' CHECK IN ('Pending','Planned','Done','Dismissed')`, `created_at TEXT`.

### `gift_codes`
`id INTEGER PK`, `code TEXT UNIQUE`, `item_key TEXT NOT NULL` (product id), `created_by INTEGER REFERENCES users(id)`, `created_at TEXT`, `used_by INTEGER NULL`, `used_by_username TEXT NOT NULL DEFAULT ''`, `used_at TEXT NULL`.

Codes are generated with `crypto.randomBytes`, format `BMRP-XXXX-XXXX` (unambiguous alphabet). Never returned by any public route.

### `site_stats`
`key TEXT PK`, `value INTEGER NOT NULL`. Keys: `visitors`.

### Indexes
`orders(user_id)`, `orders(order_status)`, `orders(payment_status)`, `sessions(user_id)`, `suggestions(user_id)`, `suggestions(status)`.

## 4. API

All requests/responses are JSON. Errors use `{ error: string, fields?: Record<string,string> }` with proper HTTP status codes. Authentication = session cookie `bmrp_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `COOKIE_SECURE=1`, 30-day `Max-Age`).

### Public
| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | `{ ok: true }` |
| GET | `/api/config` | Public site config: discord URL, server ip/port, launch date, server status |
| GET | `/api/products` | Active products sorted by category order + sort order |
| GET | `/api/shop/overview` | `{ topSupporter, recentSupporters, stats: { visitors, members } }` |
| POST | `/api/visit` | Increment visitor count (client calls once per browser session), returns `{ visitors }` |

### Auth / account
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | `{ email, password, username, ingame_name? }` → creates user, creates session, returns `{ user }` |
| POST | `/api/auth/login` | — | `{ email, password }` → `{ user }`; generic error on failure |
| POST | `/api/auth/logout` | session | deletes session row, clears cookie |
| GET | `/api/auth/me` | session | `{ user, owned_items }` or 401 |
| PATCH | `/api/account/profile` | session | `{ ingame_name?, steam64? }` → `{ user }` |
| POST | `/api/account/password` | session | `{ current_password, new_password }` → verifies current, updates hash, rotates session |
| GET | `/api/account/orders` | session | own orders, newest first (with items) |
| GET | `/api/account/suggestions` | session | own feedback |
| POST | `/api/account/suggestions` | session | `{ type, text }` |
| POST | `/api/gift-codes/redeem` | session | `{ code }` → grants item if unused and not owned |

### Orders
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/orders` | session | `{ items: [{ kind:'product', key } | { kind:'donation', amount_cents }], is_gift, gift_steam64?, notes? }` → validates everything server-side, creates order `Awaiting Payment / Pending / Queued`, returns order |
| GET | `/api/orders/:code` | owner or staff | order detail |

### Admin (staff = role ≥ 2; super = role ≥ 9)
| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/admin/stats` | ≥ 2 | orders, revenue (Completed), pending, members, open feedback |
| GET | `/api/admin/orders?search=&status=` | ≥ 2 | filtered orders with buyer username |
| GET | `/api/admin/orders/:code` | ≥ 2 | order detail with buyer |
| PATCH | `/api/admin/orders/:code` | ≥ 2 | `{ action: 'confirm_payment'|'processing'|'complete'|'fail'|'refund'|'reopen', admin_notes? }` |
| GET | `/api/admin/suggestions` | ≥ 2 | all feedback |
| PATCH | `/api/admin/suggestions/:id` | ≥ 2 | `{ status }` |
| GET | `/api/admin/gift-codes` | ≥ 2 | list codes with item name |
| POST | `/api/admin/gift-codes` | ≥ 2 | `{ product_id, count? (1–10) }` → creates codes |
| DELETE | `/api/admin/gift-codes/:id` | ≥ 2 | delete an unused code |
| GET | `/api/admin/products` | ≥ 9 | all products incl. inactive |
| PATCH | `/api/admin/products/:id` | ≥ 9 | `{ name?, description?, price_cents?, active? }` |
| GET | `/api/admin/users` | ≥ 9 | users with owned item counts |
| PATCH | `/api/admin/users/:id/role` | ≥ 9 | `{ role }` allowed values 0,1,2,3,9; cannot change own role (prevents self lockout) |

## 5. Order state machine

```
                 confirm_payment            processing
Pending / Awaiting Payment ─────────► Processing / Paid ─────► Processing / Paid
        │                                   │
        │ fail                              │ complete
        ▼                                   ▼
   Failed / Awaiting Payment          Completed / Paid / Delivered
        │ reopen                            │ refund
        └──────────► Pending               Refunded / Refunded
```

- `confirm_payment`: allowed from `Pending` or `Failed` when payment is `Awaiting Payment`. Sets payment `Paid`, order `Processing`.
- `processing`: allowed when payment is `Paid` and order is `Pending`/`Processing`. Sets order `Processing`.
- `complete`: allowed when payment is `Paid` and order is `Pending`/`Processing`. Sets order `Completed`, delivery `Delivered` (or `Manual Required` if a gift target has no account), `completed_at`.
  - **Fulfilment**: for each product line (not donations), insert into `user_items` for the buyer (self) or for the user whose `steam64` equals `gift_steam64` (gift). If a gift recipient does not exist, no grant is made, delivery is `Manual Required`, and `admin_notes` gets an explanatory line.
  - Running `complete` twice does not duplicate grants (`INSERT OR IGNORE`).
- `fail`: from `Pending`/`Processing` when not Completed/Refunded. Order `Failed`, delivery `Failed`.
- `refund`: from any paid state. Payment `Refunded`, order `Refunded`. Does not auto-remove owned items (documented limitation; staff handle in-game).
- `reopen`: from `Failed`/`Refunded` only. Back to `Pending`, keeps payment status (shows a warning in UI that refunds may need re-confirmation). Simpler: only from `Failed` → `Pending`. Refunded orders are terminal. (Implemented this way.)

Supporters: no writes. `topSupporter` and `recentSupporters` are computed with SQL from orders where `payment_status = 'Paid' AND order_status = 'Completed'`, buyer username, ordered by sum / date.

## 6. Security

- **Authentication**: sessions with 256-bit random tokens; only SHA-256 hash stored in SQLite. Cookie flags as above. Logout deletes the row.
- **Passwords**: scrypt (N=16384, r=8, p=1, 64-byte key, 16-byte salt) with `timingSafeEqual`. Min 8 chars, max 128.
- **Authorization**: every privileged operation checks the role from the database on the server. Client route guards are UX only.
- **Prices & totals**: never accepted from the client. Order creation loads products by key from DB, rejects inactive, owned, or prerequisite-missing items, and sums DB prices.
- **Validation**: centralized validators, type checks, string trims and length caps:
  - email ≤ 254, format check; username 3–20 `[A-Za-z0-9_]`; password 8–128; ingame_name ≤ 32; steam64 `7656119\d{10}`; notes ≤ 500; feedback 5–1000; donation $1–$1000; quantity limits (max 20 cart lines).
- **SQL injection**: all queries use prepared statements with bound parameters.
- **Rate limiting**: in-memory fixed-window limits: login 10/5 min per IP+email, register 5/hour per IP, redeem 10/10 min per user. Returns 429 with a clear message.
- **User enumeration**: login always returns "Incorrect email or password"; registration duplicate email is a necessary exception and is standard.
- **Code exposure**: gift codes only visible to staff; unused codes never in public responses.
- **Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, minimal CSP for production (self + inline styles for React style attributes allowed).
- **Body size**: `express.json({ limit: '32kb' })`.
- **Error handling**: unknown errors return 500 with a generic message, never stack traces in production.
- **Secrets**: only in server env / `.env` (gitignored). Frontend gets only `VITE_*` public values. `.env.example` has no real secrets.
- **Seed accounts**: dev/test passwords from env with documented defaults; README says to change them.

## 7. Frontend architecture

- `AuthContext`: loads `/api/auth/me` once, exposes `user`, `owned_items`, `login`, `register`, `logout`, `refresh`.
- `CartContext`: `localStorage`-backed lines `{ key, kind, name, price_cents, product_id?, amount_cents? }`, duplicate prevention, max 20 lines, derived count/total.
- `ToastContext`: stack of toasts with auto-dismiss.
- `api.ts`: `apiFetch<T>(path, options)` throws `ApiClientError` with message + field errors; all pages handle loading / error / empty.
- Route guards: `RequireAuth` (redirect to `/login?next=...`), `RequireRole` (403-style panel for `/admin`).
- Vite build produces hashed assets in `dist/`; server serves `dist/` when present.

## 8. Environment variables

See `.env.example`. Server: `PORT`, `NODE_ENV`, `DB_PATH`, `COOKIE_SECURE`, `SEED_*`. Frontend (build-time): `VITE_DISCORD_URL`, `VITE_SERVER_IP`, `VITE_SERVER_PORT`.

## 9. Testing strategy

- API integration tests with `node:test` against an in-memory/temp SQLite DB and the real Express app: registration/login/session, validation, role enforcement (player vs head admin vs owner/co-owner), order creation with price tampering attempts, no locked items, ownership checks, gift validation, full order state machine and fulfilment (self + gift + unknown gift Steam64), supporters derivation, suggestions, gift code generation/redemption/double use, products editing, visitor counter, rate limit smoke test.
- Frontend: `tsc --noEmit` + `vite build`.
- Local smoke test: production server start + route checks via HTTP.
- Results recorded in `TESTING.md`.

## 10. Known limitations / future work

- Online payment provider (Stripe Checkout) is not connected. Manual staff confirmation is the only payment flow.
- No transactional email (verification, receipts, password reset).
- No in-game plugin bridge: entitlements live in this app's database.
- SQLite is single-node; move to Postgres for multi-instance deployment.
- Static staff/rules content lives in `src/data/content.ts` and needs a deploy to change.
