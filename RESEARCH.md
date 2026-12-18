# RESEARCH.md — BloodMoney Shop Research

Date: 2026-12-18
Scope: existing GitHub repository `supremacyunturned512-svg/BloodMoney-Shop` and the 11 Instagram links in the brief.
Method: full source read of the cloned repository (default branch `main`, HEAD `bfde074`) and page-level review of each Instagram URL. No video frames or audio were available; only public page metadata and captions were readable. Nothing below is guessed.

---

## 1. Existing repository analysis

### 1.1 Stack (observed)

| Layer | What the repository uses |
|---|---|
| Build | Vite 8, React 19, TypeScript 6, oxlint |
| Routing | `react-router-dom` 7 (7 routes) |
| Backend | Supabase (Postgres + Auth + Row Level Security) called directly from the browser |
| Styling | One 2,036-line `src/index.css`, Google Fonts (Oswald + Roboto Condensed), emoji icons |
| Icons | None installed in the repo (all icons are emoji or text glyphs) |
| Payment | None. Orders are inserted by the browser with `payment_status: 'Paid'`, `order_status: 'Completed'`, `delivery_status: 'Delivered'` |
| Hosting hints | `dist/_redirects` present (SPA rewrite), `bloodmoney-rp-website.zip` committed to git |

### 1.2 File inventory (observed)

- `src/main.tsx`, `src/App.tsx`, `src/index.css`
- Pages: `Home.tsx`, `Shop.tsx`, `About.tsx`, `Staff.tsx`, `Rules.tsx`, `GettingStarted.tsx`, `Admin.tsx`
- Components: `Layout.tsx`, `AuthModal.tsx`, `AccountModal.tsx`, `CartModal.tsx`, `AdminPanel.tsx`
- Lib: `supabase.ts` (client + types + role/status constants), `auth-context.tsx`, `cart-context.tsx`
- Migrations: 4 SQL files (initial schema, hardcoded admin user, identity fix, profile trigger)
- Public assets: `bmrp-logo.jpg`, `favicon.jpg`, `favicon.svg`, `icons.svg`
- `dist/` is committed (built output)

### 1.3 Routes (observed)

| Route | Page | Purpose |
|---|---|---|
| `/` | Home | Hero, visitor/stat bar, "why us" story, feature grid, Discord CTA |
| `/shop` | Shop | Store with 4 tabs: Rank Packages, Upgrades, Vault Upgrades, Donate; supporter leaderboard |
| `/about` | About | Server story, philosophy, feature list |
| `/staff` | Staff | Team cards, click for profile (click state, not a route) |
| `/rules` | Rules | 5 accordion sections of rules |
| `/getting-started` | Getting Started | 6-step onboarding guide, server status |
| `/admin` | Admin | Orders, stats, suggestions, users (rendered for all, data relies on RLS) |
| — | Modals | `AuthModal`, `AccountModal` (profile / purchases / password), `CartModal` (cart / payment / confirm), floating `AdminPanel` |

There is no 404 route, no URL for login/register/account/checkout/order detail.

### 1.4 Database (observed — Supabase migration `001`)

| Table | Key columns | RLS policies |
|---|---|---|
| `profiles` | `id` (=auth user), `username` UNIQUE, `ingame_name`, `steam64`, `role` int, `owned_items` text[], `created_at` | select / insert / update own row only |
| `orders` | `id`, `user_id`, `order_id` UNIQUE, `steam64`, `gift_steam64`, `is_gift`, `items` jsonb, `total` decimal, `payment_method` default `'stripe'`, `payment_status` default `'Awaiting Payment'`, `order_status`, `delivery_status`, `notes`, timestamps | select / insert / update own rows only |
| `suggestions` | `id`, `user_id`, `username`, `type`, `text`, `status` | **select for anon + authenticated with `USING (true)`**, insert any authenticated |
| `supporters` | `id`, `username`, `amount`, `created_at` | select public, insert any authenticated |
| `gift_codes` | `id`, `code` UNIQUE, `item_key`, `item_name`, `created_by`, `used`, `used_by`, `used_at` | **select for anon + authenticated with `USING (true)`** — no insert/update policy |
| `visitor_count` | single row `id=1`, `count` | select / insert / update public with `true` |

Migrations `002`–`004`: create an admin auth user directly in `auth.users` with a hardcoded email and plaintext password in the migration file (`crypt(..., gen_salt('bf'))`), fix the identity `sub`, and add a `handle_new_user()` trigger that auto-creates a profile.

Role values (observed in `supabase.ts`): `0 Player, 1 Admin, 2 Head Admin, 3 Owner, 9 Co-Owner`.
`isAdmin()` = role ≥ 2 (Head Admin and above). `isSuperAdmin()` = role ≥ 9 (Co-Owner only).

### 1.5 Feature behavior (observed, by file)

#### Home (`Home.tsx`)
- Hero with logo image, tagline "Unturned Roleplay · Survive. Grind. Dominate.", Join Discord + View Shop buttons.
- Stats bar: website visitors (incremented from the browser on every mount), players "5" (hardcoded), server status "Under Dev", launch date "06/30/2026", game "Unturned".
- "We've Seen What Doesn't Work" section with 4 story cards (emoji icons).
- "What We're Building" section with 6 feature items.
- Discord CTA strip.

#### Shop (`Shop.tsx`)
- Supporter boxes: "Top Customer" (aggregates all `supporters` rows by username in the browser) and last 5 supporters. No server-side aggregate.
- 4 tabs:
  - **Ranks**: VIP $5, VIP+ $10 (badge "Popular"), MVP $15 (requires owned `vip-plus`), MVP+ $20 (requires owned `mvp`, badge "Best Value"). Each has 5–8 bullet perks.
  - **Upgrades**: VIP→VIP+ $5 (requires `vip`), VIP+→MVP $5 (requires `vip-plus`), MVP→MVP+ $5 (requires `mvp`).
  - **Vault**: 15 slots $10, 20 slots $15 (requires `vault-15`), 25 slots $20 (requires `vault-20`), 30 slots $25 (requires `vault-25`).
  - **Donate**: custom amount ≥ $1, added to cart as `donation-<timestamp>`.
- Add-to-cart rules implemented in the browser with `alert()`: must be logged in; prerequisite must be in `profile.owned_items`; cannot add an already-owned item; duplicate `itemKey` silently ignored.
- Product catalog is hardcoded in JSX; no admin product management exists.

#### Cart & checkout (`CartModal.tsx`, `cart-context.tsx`)
- Cart lives only in memory (lost on refresh).
- Steps: cart → payment → confirmation.
- Payment step: choose "for myself" or "gift"; gift requires a valid 17-digit Steam64 (`/^7656119\d{10}$/`). A blue notice says: *"For demo purposes, clicking Complete Purchase will mark the order as paid."*
- On "Complete Purchase": inserts an order with `Paid / Completed / Delivered`, then inserts a `supporters` row from the browser, clears the cart, shows a generated order ID (`BMRP-...`).
- No order items are ever granted to `owned_items`. No email/receipt. No order history.

#### Auth (`AuthModal.tsx`, `auth-context.tsx`)
- Email + password login/register through Supabase Auth.
- Register captures username (3–20 chars, `[A-Za-z0-9_]`), in-game name, email, password (min 6).
- `signUp` also upserts a `profiles` row from the browser. Error messages mapped to friendly text.
- No password reset flow. No email verification handling.

#### Account (`AccountModal.tsx`)
- Tabs: Profile, Purchases, Password.
- Profile: shows role, in-game name, member since, owned items; lets the user save a Steam64 ID.
- Purchases: **placeholder text only** — no order list is fetched.
- Password: form asks for current / new / confirm, but only calls `supabase.auth.updateUser({ password })` — the current password is never verified.

#### Admin (`Admin.tsx`, `AdminPanel.tsx`)
- `/admin` is reachable by anyone; it only hides sections behind `isSuperAdmin()`. Data loading relies on RLS, but RLS only allows a user to read their own orders — so the admin order table cannot show other players' orders.
- Stats: total orders, revenue (sum of Completed), pending.
- Orders table with search + status filter; detail modal with Confirm Payment, Processing, Complete & Deliver.
- `completeOrder` sets Completed/Paid/Delivered and inserts a `supporters` row using the **admin's username** and `order.total` (not the buyer's).
- Super-admin-only: suggestions list with Done / Dismiss, users table with role dropdown (writes `profiles.role`).
- Floating "Admin Panel" widget in the layout that only links to `/admin`.
- No product management, no gift code management, no notes field UI, no refund/failed actions in UI.

#### Staff / Rules / Getting Started / About
- All content is static in the component files.
- Staff: 5 members (Mellow — Owner, Opz Winston — Co-Owner, Shark — Server Director, Harry — Assistant Director, JJ — Head Admin), with bio / responsibilities / contact detail view.
- Rules: 5 sections, accordion (single open).
- Getting Started: 6 steps, hardcoded Steam / Discord links, "Under Development", launch date June 30, 2026.
- Discord invite used throughout: `https://discord.gg/A6a7XcfP9P`.

#### Layout (`Layout.tsx`)
- Sticky dev banner ("in development"), nav (Home, About, Staff, Laws & Rules, Getting Started, Shop, Cart badge, Login/Account, Admin for admins), mobile hamburger.
- Server info bar: IP `0.0.0.0` and port `00000` (placeholders) with click-to-copy, status "Under Development".
- Footer with Discord link and copyright.
- Scroll progress bar computed from `window.scrollY` only at render time (does not update on scroll).

### 1.6 Defects and risks found in the repository

1. **Fake payments.** Checkout writes `Paid / Completed / Delivered` from the browser; the UI itself says it is a demo. No payment processor is integrated despite `payment_method` defaulting to `'stripe'`.
2. **Privilege escalation.** `profiles` update policy lets any user update their own row, including `role`. A player can set `role = 9` (Co-Owner) and unlock admin UI.
3. **Order tampering.** `orders` update-own policy lets a buyer set their own order status, totals, and items after insert.
4. **Gift codes exposed.** `gift_codes` is selectable by anonymous users (`USING (true)`), so any visitor can list every unused code. There is no redeem UI or RPC.
5. **Suggestions leak.** All feedback is readable by anyone; insert has no ownership/length checks.
6. **Supporter spoofing.** Any logged-in user can insert arbitrary `supporters` rows; supporter totals and top-customer are computed in the browser; admin completion credits the admin's username.
7. **Visitor count is a public writable counter** and grows on every mount, including refreshes and StrictMode double effects.
8. **Owned items never updated.** Nothing grants `owned_items` after purchase, so upgrade prerequisites can never unlock through the store.
9. **Admin cannot read all orders** under RLS, and `/admin` has no route guard.
10. **Hardcoded admin password in a committed migration** and hardcoded Supabase project references in env files if deployed as-is.
11. **Secrets in frontend build**: Supabase URL/anon key are baked into the bundle (expected for Supabase, but all trust is placed in RLS).
12. **Account "Purchases" is a placeholder**; no order history, no order detail route.
13. **Password change does not verify the current password.**
14. **Cart is not persisted**; page refresh loses it.
15. **Product catalog hardcoded**; prices or availability require a code deploy.
16. **Primitive UX**: emoji icons, `alert()` for errors, no loading/error/empty states in most places, scroll progress bar never updates, no focus trapping in modals, modal state not closable with Escape, clickable cards without buttons on Staff.
17. **Placeholder data in production UI**: IP `0.0.0.0`, port `00000`, players "5", launch date is in the past relative to today's date.
18. **No automated tests, no lint/format config beyond oxlint default, no error boundary.**

---

## 2. Reference video/link analysis

### Access note (honest recording)

- All 11 URLs resolve to public Instagram reel pages. Each page returned its public metadata (creator, date, caption, some comments) when fetched.
- **None of the 11 pages show or describe the BloodMoney Shop website.** They are unrelated creator reels about web design, AI coding, and app security. The captions do not mention BloodMoney, Unturned, or a game store.
- **Video frames and audio could not be watched** through the page fetch (no logged-in session, no downloaded video). Findings below are limited to what the page metadata/captions state. I did not invent visible UI or workflows.
- Because these links do not demonstrate the BloodMoney Shop, **the videos cannot be used as a functional reference for the shop**. If the user has BloodMoney Shop screen recordings, they should be uploaded directly. The repository above was the only source of actual product functionality.
- The captions do contain general UI/UX guidance. I list it separately as "general design input", not as observed BloodMoney Shop features.

### Individual review

| # | Link | Creator / date | Caption / topic (as observed on page) | Relation to BloodMoney Shop | Design ideas usable (general) |
|---|---|---|---|---|---|
| 1 | instagram.com/reel/DhB18uut7Kn/ | theecommguy (David Feldman), Dec 16 2026 | "10 more high-craft transitions AI won't give you unless you ask for them": dark-mode wipe, number odometer, text decode, drag lift, avatar fan-out, toast stack, swipe actions, checkmark draw, carousel depth, delete collapse. Comments include "UI transitions" praise. | **Unrelated to the shop.** No product, store, or BloodMoney content. | Toast stack for cart/feedback; checkmark draw for order success; number odometer for stats; card lift on hover. Video not watched. |
| 2 | instagram.com/reel/DhEM-v1MunM/ | jahanzaib.ai (Jahanzaib Ahmed), Dec 17 2026 | "Give Claude a phone number so it calls you when it needs you. Comment CALL..." — an AI phone-call setup post. | **Unrelated.** | None for the store. Video not watched. |
| 3 | instagram.com/reel/DgBeGjWkUXU/ | charles.unemployed (Charles Liu), Nov 21 2026 | "Every AI site I've seen needs at least five of these" — starts with filler badges and random italic words; "unslop" skill. | **Unrelated.** | Avoid filler badges, gratuitous italic words, and generic AI-looking sections. Video not watched. |
| 4 | instagram.com/reel/DfqOgGco3yg/ | niki.aroca (Niki Aroca), Nov 12 2026 | "Save this for your next vibecoded project" — web/business/legal caution post (comments mention regulation and color contrast). | **Unrelated.** | Keep legal/refund/terms copy clear; ensure accessible contrast. Video not watched. |
| 5 | instagram.com/reel/DgK4AoEI0KG/ | pierredelcourr (Pierre), Nov 25 2026 | "Make sure not to get sued for these" — app/UI/legal caution post. | **Unrelated.** | Avoid copying proprietary look-and-feel; use original branding (already required by the brief). Video not watched. |
| 6 | instagram.com/reel/DgwYVowRIIm/ | bendoescareer (Ben), Dec 9 2026 | "The skill that teaches Claude all of this is in the bio." Comments mention change blindness, animating items into the cart, and inline validation on blur then live after first error. | **Unrelated.** | Animate add-to-cart with a visible destination (cart badge); validate fields on blur, then live after the first error. Video not watched. |
| 7 | instagram.com/reel/DgWIRkYtR2T/ | theecommguy (David Feldman), Nov 29 2026 | "10 UX/UI tips that make websites easier to use" (ecommerce/website tags). Comment warns that overly specific sign-in error messages enable user enumeration. | **Unrelated.** | Use a single generic sign-in error message (avoids account enumeration); clear, usable forms. Video not watched. |
| 8 | instagram.com/reel/DgvFnnDRWrz/ | bendoescareer (Ben), Dec 9 2026 | "ALL 5 Laws": Hick's law (fewer choices), Postel's law (accept messy input, clean output), Tesler's law (auto-fill what one field can answer), goal-gradient (progress starts partly filled), Doherty threshold (<400 ms feedback). | **Unrelated.** | Category tabs reduce choice overload; normalize Steam64 input (trim spaces); instant feedback toasts under 400 ms. Video not watched. |
| 9 | instagram.com/reel/DhEGkjpqy1s/ | buildercult (Adi), Dec 17 2026 | "Your paywall has twelve holes..." — clients must not decide payment status; the server must verify purchases. | **Unrelated**, but directly relevant to one defect class in the old repo (client-set `Paid`/`Completed` status). | Order status, prices, and fulfillment must be server-authoritative. Already adopted in the rebuild. Video not watched. |
| 10 | instagram.com/reel/DhEH_oczgsQ/ | nuhushaik (Nuhu Shaik), Dec 17 2026 | "Comment DESIGN for a free guide" — design guide promo (image labeled "office and text"). | **Unrelated.** | None specific. Video not watched. |
| 11 | instagram.com/reel/DfsWbkrB6vN/ | murphmaxxing (Aidan Murphy), Nov 13 2026 | "All 20 are public" app-security attacks (HTTP/2 rapid reset, long usernames, SAML bypass, JWT confusion, ReDoS, Math.random tokens, RLS bypass via views, Unicode account hijack, etc.). | **Unrelated**, but maps to security hardening topics (random session tokens from a CSPRNG, rate limits, RLS-like server checks, input length limits). | Use cryptographically secure tokens, enforce server-side authorization, validate and cap input lengths, rate-limit auth. Already adopted. Video not watched. |

### Videos summary

- Accessible pages: 11 / 11 (metadata and captions only).
- Watched (frames/audio): 0 / 11.
- Reels showing BloodMoney Shop: **0 / 11**.
- Action: request the actual BloodMoney Shop screen recordings if the links were meant to be product demos. The rebuild relies on the repository for observed functionality and marks all additions as proposed improvements.

---

## 3. Reference material summary

What the original concept actually is:

- A **gaming community website** for "BloodMoney RP", an Unturned roleplay server.
- Public information pages: home, about, staff, rules, getting started, Discord invite, server IP/port.
- A **supporter store**: rank packages (VIP, VIP+, MVP, MVP+), upgrade paths, vault storage upgrades, and custom donations.
- **Player accounts** with email/password, in-game name, Steam64, and owned items.
- A **cart and order flow** with self or gift purchases.
- A **staff admin panel** for orders, suggestions, and user roles.
- Social proof via top supporter / recent supporters.

What holds the concept back:

- No real payment path, browser-trusted order status, exposed gift codes and suggestions, role escalation, no fulfillment, placeholder account purchases, dated visual style, and poor mobile/accessibility behavior.

These findings drive `FEATURES.md`, `DESIGN.md`, and `ARCHITECTURE.md`.
