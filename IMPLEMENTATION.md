# Implementation Notes

## Stack

- **Backend:** Node.js, Express 5, built-in `node:sqlite` (`DatabaseSync`), TypeScript compiled to `server-dist/`.
- **Frontend:** React 19, TypeScript, Vite 8, react-router-dom 7, lucide-react, local `@fontsource-variable` fonts (Manrope, Inter).
- **Auth:** scrypt password hashes, random session tokens stored as SHA-256 hashes, HttpOnly cookie `bmrp_session` (`SameSite=Lax`, `Secure` when `COOKIE_SECURE=1`).
- **Running:** `npm run dev` runs the API (tsx watch, port 8787) and Vite (port 5173, proxy `/api`). `npm run build && npm start` serves `dist/` plus the API from port 8787 with SPA fallback.

## Folder map

```
bloodmoney-shop/
  server/
    index.ts            entry point: loads config, opens DB, seeds, starts Express
    app.ts              app factory, security headers/CSP, API routes, static SPA fallback
    config.ts           env loading and defaults
    db.ts               schema and helpers
    seed.ts             products + seed accounts (Owner, Co-Owner, demo player)
    security.ts         password hashing, sessions, rate limiters, role middleware
    validation.ts       roles, validation rules, limits
    services/
      catalog.ts        products, owned items, entitlement grants
      supporters.ts     Top/Recent supporters (paid + completed orders only), stats
      orders.ts         order creation, state machine, fulfilment, admin lists/stats
    routes/
      auth.ts           register, login, logout, me
      account.ts        profile, password, own orders, feedback, gift-code redeem
      catalog.ts        health, config, products, shop overview, visit counter
      orders.ts         place order, view own order (staff can view any)
      admin.ts          orders, refunds, feedback, gift codes, products, users/roles
    tests/api.test.ts   API integration tests (in-memory DB)
  src/
    components/         Header, Footer, Logo, LogoutModal, Modal, ProductCard, CartDrawer, ToastViewport, etc.
    context/            Auth, Cart, Site, Toast providers
    data/content.ts     staff profiles, rules, getting-started steps
    hooks/              useProductActions (cart/owned state), useReveal
    lib/                api client, types, format helpers, validation, visits counter helper
    pages/              Home, Shop, About, Staff, Rules, GettingStarted, Login, Register,
                        Checkout, Account, OrderDetail, Admin, NotFound
    styles/             tokens.css, base.css, components.css, layout.css, pages.css
  public/images/        hero.jpg, logos/bm-*.webp (seasonal logos)
```

## Key behavior

### Roles and permissions

| Role | Value | Access |
| --- | --- | --- |
| Player | 0 | Own account, orders, feedback |
| Admin | 1 | Same as player |
| Head Admin | 2 | Staff panel: orders, feedback, gift codes |
| Owner | 8 | Full admin: staff areas plus purchase histories of every user, refunds, products, users, roles |
| Co-Owner | 9 | Same full admin permissions as Owner |

`STAFF_MIN_ROLE = 2`, `SUPER_ADMIN_ROLE = 8`. Role 8 and 9 are both `>= SUPER_ADMIN_ROLE`, so the Owner and Co-Owner have identical permissions. The admin API blocks non-staff with 403. The last remaining Owner/Co-Owner cannot be demoted. Users cannot change their own role.

Seed accounts: `blood` (role 8, Owner) and `opz_winston` (role 9, Co-Owner). Defaults are in `.env.example`; change before real use.

### Orders

Client sends only item keys, donation amounts, gift Steam64, and notes. Server reads prices from the catalog, rejects duplicates/unknown items/unavailable items, ignores client prices and names. Product orders reject items the buyer (or gift recipient) already owns. There are no prerequisite locks: every item can be bought on its own.

Status flow:
- Create: `Awaiting Payment / Pending / Queued`.
- `confirm_payment` → `Paid / Processing / Queued` (allowed from Pending or Failed with Awaiting Payment).
- `processing` → keeps Paid, sets Processing.
- `complete` → requires Paid; grants product entitlements to the buyer (or linked gift recipient) and sets `Completed / Delivered`; unlinked gift Steam64 becomes `Completed / Manual Required` with an admin note.
- `fail` → `Failed / Failed`; `reopen` → Pending/Queued.
- `refund` → `Refunded / Refunded` (only paid orders; refund keeps entitlement records as-is and removes the order from supporter totals because those require Paid + Completed).

Admin users list shows order count and total paid per user, with a "View orders" shortcut that filters the Orders tab by that username. Orders tab shows buyer username/email, items, notes, and all actions.

### Supporter board and stats

- Top supporter and recent supporters use `payment_status = 'Paid' AND order_status = 'Completed'` only. A fresh database has no orders, so both are empty and Top supporter shows "No supporters yet. Be the first."
- Completed donations count toward supporter totals; donations never grant entitlements.
- Visitors start at 0. `POST /api/visit` increments `site_stats.visitors` (rate-limited per IP). The frontend calls it once per browser tab session through `src/lib/visits.ts`. On the home page, the overview fetch waits for that visit call so the first view already shows the new count.
- Registered players = total user accounts; it changes only when an account is registered (or seeded).

### Shop search and donations

- Search checks name, tagline, description, and ID across all three product categories. When the search box has text, results replace the active tab view and are grouped by category. The Search button submits the same search; clearing the box returns to the active tab. "Clear search" empties the box.
- Donation limits: `$1` minimum, `$100` maximum, checked on the client (Shop page) and server (`DONATION_MAX_CENTS = 10000`). Preset chips: $5, $10, $25, $50, $100.

### Seasonal logo

`src/components/Logo.tsx` picks a logo from the date with `getLogoSeason(date)`:
- New Year: Dec 26 – Jan 2 → `bm-newyear.webp`
- Valentine's Day: Feb 1 – Feb 14 → `bm-valentines.webp`
- Easter: Good Friday – Easter Monday (Easter Sunday calculated by the Gregorian algorithm) → `bm-easter.webp`
- Thanksgiving: Nov 15 – Saturday after the 4th Thursday of November → `bm-thanksgiving.webp`
- Christmas: Dec 1 – Dec 25 → `bm-christmas.webp`
- Otherwise → `bm-default.webp`

The logo is used in the header and footer (`LogoMark`). Images came from the user's attachments and live in `public/images/logos/`.

### Staff page

`src/data/content.ts` holds staff profiles. Owner is **Blood** (all old "Mellow" text updated). Opz Winston is Co-Owner. Shark, Harry, and JJ names are removed: their cards remain with role, bio, responsibilities, and contact text, but no name or personal initials (a generic icon is shown). Their card body text no longer includes those names.

### Toasts and logout

- Toast viewport is fixed at the top center of the screen (`.toast-viewport` in `components.css`). Cart add/remove, donation, and other notifications use it.
- "Log out" in the header account menu, the mobile menu, and the Account security tab opens `LogoutModal` ("Confirm logout") with Cancel and a hold-to-confirm button. The button fills for 1.5 seconds; releasing early cancels and resets. Pointer and keyboard (Space/Enter hold) are supported.

## Decisions and limits

- No real payment processor, email sender, Discord bot, or in-game plugin bridge. Staff confirm payment and delivery manually. UI text says no card is charged online.
- SQLite is single-file and local; suitable for one server process. Sessions and rate limits are in the database / process memory.
- Frontend tests and E2E automation are not in the repo; see `TESTING.md` for what was checked by hand and with API tests.
