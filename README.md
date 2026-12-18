# BloodMoney RP — Website and Supporter Shop

A full rebuild of the BloodMoney RP Unturned community site and supporter store. It is a self-contained Node + React project. The old repository was used for research only and is not part of this app.

## Quick start

Requirements: Node.js 24 or newer (tested on Node 26, which provides the built-in `node:sqlite` module).

```bash
cd bloodmoney-shop
npm install
npm run dev
```

`npm run dev` starts the API on `http://127.0.0.1:8787` and the Vite dev server on `http://127.0.0.1:5173` (which proxies `/api` to the API).

Production mode:

```bash
npm run build     # typecheck, build frontend to dist/, compile server to server-dist/
npm start         # serves the site and API on http://127.0.0.1:8787
```

Checks:

```bash
npm run typecheck
npm test          # 14 API test groups
```

## Test accounts (created only on an empty database)

| Role | Email | Password | Username |
| --- | --- | --- | --- |
| Owner (role 8) — full admin | `blood@bloodmoney.local` | `BloodPass123!` | `blood` |
| Co-Owner (role 9) — full admin | `opz_winston@bloodmoney.local` | `OpzWinstonPass123!` | `opz_winston` |
| Player (role 0) | `player@bloodmoney.local` | `PlayerPass123!` | `demo_player` |

Change these with `.env` (`SEED_OWNER_*`, `SEED_COOWNER_*`, `SEED_PLAYER_*`) before any real deployment. The Owner and Co-Owner have the same full permissions: they see every order and purchase history, can refund orders, review all feedback, manage gift codes, products, and user roles.

A fresh database starts clean: 0 visits, 0 supporters, 0 orders, and 3 accounts. The visitor count goes up by 1 when a new browser tab session opens the site. The registered-player count goes up only when an account is created. The Top supporter and Recent supporters lists are calculated from paid and completed orders only.

## What is in the site

- Public: Home, Shop (ranks, upgrades, vault upgrades, donate), About, Staff, Rules, Getting started.
- Shop: search across the whole store, cart drawer, gift orders, gift codes, checkout. No item is locked behind another purchase. Online donations are $1 to $100.
- Account: profile and Steam64, owned items, gift-code redemption, order history, feedback, password change.
- Admin panel: orders, purchase history per user, order actions (confirm payment, processing, complete and deliver, fail, reopen, refund), feedback, gift codes, products, users and roles.
- Seasonal header logo: the logo changes with the date — New Year (Dec 26–Jan 2), Valentine's Day (Feb 1–14), Easter (Good Friday to Easter Monday), Thanksgiving (Nov 15 to the Saturday after Thanksgiving), Christmas (Dec 1–25), and the default BM logo for the rest of the year. Images are in `public/images/logos/`.
- Log out: opens a "Confirm logout" window with Cancel and a hold-to-confirm button (hold for about 1.5 seconds).

## Payment model

No online payment processor is connected. Order creation does not charge a card. Orders start as "Awaiting Payment / Pending / Queued". Staff confirm payment manually (for example through Discord), then mark the order processing and complete. Completing a product order grants the item to the buyer, or to the linked gift recipient. Gift orders with no linked account become "Manual Required" with a staff note.

Stripe, PayPal, email, Discord bots, and in-game plugin delivery are not built. See `ARCHITECTURE.md` for the full boundary list.

## Environment variables

Copy `.env.example` to `.env` and edit values as needed.

| Variable | Purpose |
| --- | --- |
| `PORT` | API and production server port (default 8787) |
| `NODE_ENV` | `development` or `production` |
| `DB_PATH` | SQLite file path (default `data/bloodmoney.db`) |
| `COOKIE_SECURE` | `1` when serving over HTTPS |
| `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD`, `SEED_OWNER_USERNAME`, `SEED_OWNER_INGAME` | Owner seed account |
| `SEED_COOWNER_EMAIL`, `SEED_COOWNER_PASSWORD`, `SEED_COOWNER_USERNAME`, `SEED_COOWNER_INGAME` | Co-Owner seed account |
| `SEED_PLAYER_EMAIL`, `SEED_PLAYER_PASSWORD` | Test player seed account |
| `VITE_DISCORD_URL`, `VITE_SERVER_IP`, `VITE_SERVER_PORT` | Public frontend values, fixed at build time |

Secrets stay on the server. Never put secrets in `VITE_*` variables.

If you have an old `data/bloodmoney.db` from an earlier build, delete it before starting so the new seed (new accounts, no demo orders, no locked products, role 8 Owner) is created.

## Documentation

- `RESEARCH.md` — old site and repository review, including the 11 Instagram reels (all page metadata loaded, 0 watched, none about BloodMoney Shop).
- `FEATURES.md` — feature inventory and decisions.
- `DESIGN.md` — "Night Shift" design system.
- `ARCHITECTURE.md` — stack, database, API, order state machine, security.
- `IMPLEMENTATION.md` — how the new code is organized and what changed.
- `TESTING.md` — checks run, results, and what was not verified.
