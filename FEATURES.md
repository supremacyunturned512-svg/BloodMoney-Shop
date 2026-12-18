# FEATURES.md — Feature Inventory

Legend for "Decision":
- **Keep** — work the same way as observed.
- **Improve** — keep the purpose, fix the behavior or weak spots.
- **Redesign** — keep the idea, new implementation or interaction.
- **New (proposed)** — not present in the repo or reels; added as a clear improvement.

Sources: `RESEARCH.md` (repository = OBSERVED; reels only gave general UI advice, never BloodMoney features).

---

## 1. Website pages

| Feature | What it does | How the old site did it | Where it belongs now | Data needed | Decision |
|---|---|---|---|---|---|
| Home page | Community landing page and entry to shop | OBSERVED: hero, stats bar, story cards, feature grid, Discord CTA | `/` | Visitor count, member count, server status, hero image | Redesign |
| Shop page | Store catalog and leaderboard | OBSERVED: 4 tabs, hardcoded cards, supporter boxes | `/shop` | Products, owned items, supporter totals | Redesign |
| About page | Server story and philosophy | OBSERVED: static text cards | `/about` | Static content | Redesign |
| Staff page | Team directory and profiles | OBSERVED: staff cards → in-page detail state | `/staff` | Static staff content | Redesign |
| Rules page | Rule list by section | OBSERVED: 5 accordions | `/rules` | Static content | Redesign |
| Getting Started page | Onboarding steps | OBSERVED: 6 steps, launch status | `/getting-started` (nav label "Guide") | Static content, Discord URL | Redesign |
| Admin page | Staff back office | OBSERVED: `/admin` open to anyone, relies on RLS | `/admin` protected by server role check | Orders, users, suggestions, gift codes, products | Redesign |
| Login / Register | Account access | OBSERVED: modal from nav | `/login` and `/register` routes with shared UI | Email, password, username, in-game name | Redesign |
| Account page | Profile, purchases, password | OBSERVED: modal with placeholder Purchases tab | `/account` with tabs: Overview, Orders, Password, Feedback | Profile, owned items, orders, suggestions | Redesign |
| Checkout page | Place order for cart | OBSERVED: modal step inside cart | `/checkout` | Cart, profile, Steam64, order input | Redesign |
| Order confirmation / detail | See an order's status | OBSERVED: one-off confirmation text in modal | `/orders/:code` (owner or staff) | Order + items + status timeline | New (proposed) |
| 404 page | Unknown route handling | OBSERVED: none | `*` | None | New (proposed) |

## 2. Navigation

| Feature | What it does | Old behavior | New location | Data | Decision |
|---|---|---|---|---|---|
| Desktop header | Main links + account + cart | OBSERVED: sticky nav with text links | Sticky glass header; links Home, Shop, About, Staff, Rules, Guide; right: cart button with count, account menu | Session, cart count | Redesign |
| Mobile menu | Small-screen navigation | OBSERVED: hamburger, `.open` panel | Accessible slide-down panel, closes on route change and Escape | None | Improve |
| Cart access | Open cart | OBSERVED: nav button opens modal | Header cart button opens slide-over cart drawer | Cart | Redesign |
| Account menu | Profile / admin / logout | OBSERVED: clicking username opened modal | Dropdown: Account, Orders, Admin (if allowed), Log out | Session, profile | Redesign |
| Server info bar | Show and copy IP/port | OBSERVED: separate bar under nav, placeholders `0.0.0.0:00000` | Compact strip inside header area with copy buttons and "In development" status; values from env config | Public config | Improve |
| Dev banner | Announce development | OBSERVED: sticky striped banner | Replaced by slim announcement note; not sticky | None | Redesign |
| Discord links | Invite players | OBSERVED: hardcoded `discord.gg/A6a7XcfP9P` | Same invite, read from env config with same default | `VITE_DISCORD_URL` | Keep |
| Admin link | Open admin area | OBSERVED: shown when `isAdmin()` (role ≥ 2) | Shown when role ≥ 2; route guarded on client and API | Session profile | Improve |
| Footer | Site links and copyright | OBSERVED: minimal footer | Multi-column footer with navigation, community, store and status | Config | Redesign |
| Scroll progress | Reading indicator | OBSERVED: broken (never updates on scroll) | Removed; not needed | None | Remove |

## 3. User accounts

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Register | Create account | OBSERVED: email, password, username, in-game name via Supabase; profile upsert from browser | Server route validates and hashes password (scrypt); creates user in one transaction; logs in immediately | `users` | Improve |
| Login | Sign in | OBSERVED: Supabase password login | Server verifies scrypt hash; creates random session token stored hashed; HttpOnly cookie | `users`, `sessions` | Improve |
| Logout | End session | OBSERVED: client signOut | Server deletes session row and clears cookie | `sessions` | Improve |
| Session restore | Keep user logged in | OBSERVED: Supabase session | `GET /api/auth/me` on load; 30-day sliding refresh | `sessions` | Improve |
| Username rules | 3–20 chars `[A-Za-z0-9_]` | OBSERVED: client-only check | Same rule enforced on server + case-insensitive uniqueness | `users.username` | Improve |
| Email validation | Valid email | OBSERVED: HTML required + Supabase | Server format check, lowercase normalization, case-insensitive uniqueness | `users.email` | Improve |
| Password rules | Min length | OBSERVED: min 6 | Min 8 characters; still simple to remember; hashed with scrypt + per-user salt | `users.password_hash` | Improve |
| Error messages | Friendly errors | OBSERVED: mapped Supabase strings; login revealed invalid email vs wrong password | Generic sign-in error ("Incorrect email or password"), field-level validation errors elsewhere | None | Improve |
| Change password | Update password | OBSERVED: did NOT verify current password | Server verifies current password, updates hash, rotates session | `users`, `sessions` | Improve |
| Rate limiting | Slow brute force | OBSERVED: none | In-memory limit on login/register/redeem endpoints | Memory | New (proposed) |
| Password reset | Recover account | OBSERVED: none | Not built (needs email provider; out of scope, listed in future work) | — | Not built |

## 4. Shopping experience

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Product catalog | List rank/upgrade/vault packages | OBSERVED: hardcoded JSX | Products loaded from database via API; seeded with the 11 observed products and exact prices | `products` | Improve |
| Category tabs | Filter catalog | OBSERVED: Ranks / Upgrades / Vault / Donate tabs | Same 4 categories with counts; keyboard-accessible tab list | `products.category` | Redesign |
| Search | Find product | Not present | Proposed: search box on Shop filtering by name/description | Client-side | New (proposed) |
| Owned state | Show what the player owns | OBSERVED: checked `profile.owned_items` | Server returns owned keys in `/auth/me`; cards show "Owned" and disable purchase | `user_items` | Improve |
| Prerequisite gating | Lock upgrades until prior tier owned | OBSERVED: client alert based on `owned_items` that never got updated | Checked on server at order creation (authoritative) and shown clearly on cards ("Requires VIP") | `products.requires_key`, `user_items` | Improve |
| Add to cart | Put item in cart | OBSERVED: client-side with alerts | Client cart with duplicate prevention; login required; toast feedback; cart badge bounce | Local storage | Redesign |
| Donation | Custom amount | OBSERVED: amount ≥ $1 added as cart item | Custom amount $1–$1000 (cents stored), added to cart as donation line; honored as order item | Local cart, order items | Improve |
| Supporters leaderboard | Social proof | OBSERVED: browser aggregated `supporters` table; spoofable | Derived from completed, paid orders only; API returns top supporter and 5 recent; no client writes | `orders` | Improve |
| Prices in cents | Avoid float errors | OBSERVED: decimal floats | Integer cents in DB and API, formatted on display | All prices | Improve |

Observed product data retained exactly:
- Ranks: VIP $5, VIP+ $10 (Popular), MVP $15 (requires VIP+), MVP+ $20 (requires MVP, Best Value).
- Upgrades: VIP→VIP+ $5 (requires VIP), VIP+→MVP $5 (requires VIP+), MVP→MVP+ $5 (requires MVP).
- Vault: 15 slots $10, 20 slots $15 (requires 15), 25 slots $20 (requires 20), 30 slots $25 (requires 25, Max tier).
- Donation: any amount ≥ $1.

## 5. Product management

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Product records | Manage catalog | OBSERVED: none (hardcoded) | Proposed: admin product list with edit price, name, description, active toggle (super admin only, role ≥ 9) | `products` | New (proposed) |
| Product availability | Hide a product | OBSERVED: code change + deploy | Active toggle; inactive products hidden from shop and rejected by order API | `products.active` | New (proposed) |
| Prerequisite chain | Locked packages | OBSERVED: hardcoded `requiresKey` | Stored per product; preserved on edits | `products.requires_key` | Improve |

## 6. Shopping cart

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Cart drawer | Review items before checkout | OBSERVED: modal "Your Cart" | Right slide-over drawer from any page | Local storage | Redesign |
| Persistence | Keep cart after reload | OBSERVED: memory only | Persisted to `localStorage` under `bmrp_cart_v1` | Local storage | New (proposed) |
| Quantity | Multiple of same item | OBSERVED: duplicates blocked (one-time products) | Still one per product; donations are separate lines | Local storage | Keep |
| Remove / clear | Edit cart | OBSERVED: remove one, clear after order | Remove item, clear cart, undo not needed | Local storage | Keep |
| Stock/availability sync | Cart matches catalog | OBSERVED: none | Checkout re-validates prices, availability, ownership, prerequisites on server | Server | Improve |
| Add-to-cart animation | Clear feedback | Not present | Cart badge animates; toast confirms item added | Client | New (proposed) |

## 7. Checkout

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Login requirement | Must be signed in | OBSERVED: alert "Please log in first" | Checkout redirects to `/login?next=/checkout`; returns to checkout after login | Session | Improve |
| Order summary | Show items and total | OBSERVED: list + total | Summary with line items, total, and delivery account | Client + server-calculated | Redesign |
| Self or gift | Choose recipient | OBSERVED: select + gift Steam64 field | Segmented control; gift Steam64 input with inline validation, formatted hint | `orders.is_gift`, `gift_steam64` | Improve |
| Steam64 validation | 17 digits starting 7656119 | OBSERVED: regex, alert | Shared regex, inline field error on blur/live; also validated on server | `users.steam64`, `orders.gift_steam64` | Improve |
| Notes | Extra info for staff | OBSERVED: column exists, no UI | Optional order note (max 500 chars) sent to staff | `orders.notes` | Improve |
| Order placement | Create order | OBSERVED: client inserted order as Paid/Completed/Delivered (demo) | Server validates cart against DB, recalculates total, creates order with `Awaiting Payment / Pending / Queued` | `orders` | Improve |
| Payment honesty | Do not fake payment | OBSERVED: fake "Payment Successful" | Checkout clearly states no card is charged online; staff confirms payment through Discord and marks the order paid. No fake success screen. | UI copy | Improve |
| Order confirmation | Show order result | OBSERVED: modal with order ID | Redirect to `/orders/:code` with status timeline | `orders` | Redesign |
| Empty cart | Guard empty checkout | OBSERVED: button hidden | Empty state with link to shop | Client | Improve |

## 8. Payment integration

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Online card processor | Take card payments | OBSERVED: none (default label "stripe", fake demo text) | Not configured. Architecture leaves a clean service boundary for Stripe/PayPal. Manual confirmation is the working flow. | — | Not built (needs provider keys) |
| Manual payment confirmation | Staff confirms money received | OBSERVED: admin modal had "Confirm Payment" button | Working server action: `Awaiting Payment → Paid`, order `Pending → Processing` | `orders.payment_status`, `order_status` | Improve |
| Refund / Failed states | Handle reversals | OBSERVED: statuses existed, no UI actions | Admin actions: Mark Failed, Mark Refunded (reverts granted items if delivered? see architecture: refund marks statuses only and notes; item revocation is an explicit admin action in future) | `orders` | Improve |
| Supporter credit | Credit the buyer | OBSERVED: credited admin's username (bug) | Derived from order's buyer when order is Paid + Completed; no manual supporter rows | `orders` | Improve |

## 9. User dashboard

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Overview | Profile stats | OBSERVED: modal tab | Account page card: username, role, in-game name, member since, owned items with badges | `users`, `user_items` | Redesign |
| Steam64 | Link game account | OBSERVED: worked | Same validation, saved via API, success/error feedback | `users.steam64` | Improve |
| In-game name | Display name in game | OBSERVED: set only at registration | Editable on account page | `users.ingame_name` | New (proposed) |
| Purchases | Order history | OBSERVED: placeholder text | Real order list with status pills, totals, dates, link to order detail | `orders` | Improve |
| Order detail | Track an order | Not present | `/orders/:code` timeline (Placed → Payment confirmed → Processing → Delivered), item list, gift info | `orders` | New (proposed) |
| Password | Change password | OBSERVED: no current-password check | Working form with current password verification | `users`, `sessions` | Improve |
| Feedback | Send suggestion/bug report | OBSERVED: table existed, no player UI | Form in account page (type + text), list of own feedback with status | `suggestions` | Improve |
| Logout | End session | OBSERVED: worked | Header menu and account page | `sessions` | Keep |

## 10. Administrative dashboard

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Access control | Only staff can use admin | OBSERVED: page open to all; RLS blocked order reads | Client route guard + every `/api/admin/*` route requires role ≥ 2 (super actions ≥ 9) | `users.role` | Improve |
| Stats | Totals at a glance | OBSERVED: orders, revenue, pending | Orders count, revenue (Completed), pending count, members, open feedback | `orders`, `users`, `suggestions` | Improve |
| Orders list | Browse orders | OBSERVED: table; could not read other users' orders under RLS | Server-side search by code, username, Steam64; status filter; pagination via limit | `orders` | Improve |
| Order detail | Inspect one order | OBSERVED: modal | Modal with buyer info, items, notes, payment/delivery/order statuses, action buttons | `orders` | Redesign |
| Order workflow | Update status | OBSERVED: confirm payment, processing, complete (with wrong supporter credit) | Server-enforced transitions: Confirm Payment, Mark Processing, Complete & Deliver, Mark Failed, Mark Refunded | `orders` | Improve |
| Fulfilment | Grant items to buyer | OBSERVED: none (owned_items never updated) | Complete & Deliver grants `grants_key` to buyer or matched gift recipient (by Steam64); gift to unknown Steam64 → Delivery "Manual Required" | `user_items` | New (proposed) |
| Suggestions | Read feedback | OBSERVED: super admin list with Done/Dismiss | Staff tab with status filter and Pending / Planned / Done / Dismissed actions | `suggestions` | Improve |
| Users | View and change roles | OBSERVED: super admin table + role dropdown | Super admin tab; server blocks invalid roles and self-demotion of the last super admin | `users` | Improve |
| Gift codes | Create and track codes | OBSERVED: table existed, no UI, publicly readable (bug) | Staff tab: generate code for a product, list codes (used/unused), delete unused. Codes never exposed publicly. | `gift_codes` | Improve |
| Product management | Edit catalog | OBSERVED: none | Super admin tab: edit price/name/description, toggle active | `products` | New (proposed) |
| Quick admin widget | Floating shortcut | OBSERVED: floating panel linking to `/admin` | Removed (header account menu has Admin link) | — | Remove |

## 11. Database functionality

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Relational schema | Store users, orders, etc. | OBSERVED: Supabase Postgres tables | SQLite (via Node built-in `node:sqlite`), normalized tables: `users`, `sessions`, `products`, `orders`, `user_items`, `suggestions`, `gift_codes`, `site_stats` | See ARCHITECTURE.md | Redesign |
| Owned items | Track entitlements | OBSERVED: `profiles.owned_items text[]` never updated | `user_items` table, filled on fulfilment and gift-code redemption | `user_items` | Improve |
| Visitor counter | Show site visits | OBSERVED: public writable, +1 every mount | Server increments via `POST /api/visit` once per browser tab session; starts at 0; value returned from API | `site_stats` | Improve |
| Constraints | Data integrity | OBSERVED: basic | `CHECK` constraints on roles/statuses/amounts, unique indexes on email/username/order code, foreign keys ON, WAL mode | Schema | Improve |
| Migrations | Schema setup | OBSERVED: 4 SQL files | Idempotent schema creation on startup (`server/db.ts`) + seed (`server/seed.ts`) | `data/*.db` | Improve |
| Backups | Keep data safe | Not present | SQLite file backups documented in README (copy `data/` directory) | — | New (proposed) |

## 12. Notifications

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Toast notifications | In-app feedback | OBSERVED: `alert()` popups | Toast stack provider: success / error / info, auto-dismiss, aria-live | Client | New (proposed) |
| Form inline errors | Field feedback | OBSERVED: text banner only | Field-level errors, validate on blur then live after first error | Client | New (proposed) |
| Order status notice | Tell user what happens next | OBSERVED: fake "Payment Successful" | Clear next-step copy on checkout and order detail | UI copy | Improve |
| Email notifications | Receipts / status email | Not present | Not built (needs email provider) | — | Not built |
| Discord bot notifications | Alert staff | Not present | Not built (future work) | — | Not built |

## 13. Settings

| Feature | What it does | Old behavior | New behavior | Data | Decision |
|---|---|---|---|---|---|
| Server IP / port | Connect info | OBSERVED: hardcoded placeholders `0.0.0.0` / `00000` | Configurable via `VITE_SERVER_IP` / `VITE_SERVER_PORT` env; copy buttons | Env config | Improve |
| Discord URL | Community link | OBSERVED: hardcoded | Configurable via `VITE_DISCORD_URL`, default same invite | Env config | Improve |
| Launch date / status | Server availability | OBSERVED: hardcoded "Under Development" | Same status text, data-driven from a config module | Config | Keep |
| Site title / meta | SEO basics | OBSERVED: title + description | Title, description, theme color, Open Graph basic tags | `index.html` | Improve |
| Admin-editable site settings | Change store text | Not present | Not built (documented future work) | — | Not built |

## 14. Responsive design

| Feature | What it does | Old behavior | New behavior | Decision |
|---|---|---|---|---|
| Breakpoints | Desktop, tablet, mobile layout | OBSERVED: horizontal-scrolling nav, cramped cards | Mobile-first CSS with breakpoints at 640, 900, 1200 px; grids collapse; no horizontal scroll | Redesign |
| Mobile nav | Navigate on phone | OBSERVED: hamburger | Accessible slide panel with focus/Escape close | Improve |
| Tables on mobile | Admin orders/users | OBSERVED: wide tables scroll | Horizontal scroll wrapper + stacked order cards on small screens | Improve |
| Cart drawer | Usable on phone | OBSERVED: centered modal | Full-width drawer on mobile | Redesign |
| Touch targets | Usable buttons | OBSERVED: some 9–11px text buttons | Minimum 40px targets, readable 15–16px body text | Improve |

## 15. Other discovered features

| Feature | What it does | Old behavior | New behavior | Decision |
|---|---|---|---|---|
| Gift codes | Redeemable codes for free items | OBSERVED: table + columns only; codes publicly listable; no UI | Player redeem box on Account page; admin code generator; grants item on redeem; single-use | Improve |
| Suggestions / feedback | Community feedback | OBSERVED: admin super-admin list only | Player feedback form + list; admin status workflow | Improve |
| Staff profiles | Introduce team | OBSERVED: static, click cards | New staff page with grouped leadership/team, readable profiles, accessible expandable cards | Redesign |
| Rules accordion | Show rules | OBSERVED: single-open accordion | Multi-open accordion with search? No — keep simple accessible accordion with first section open | Redesign |
| Getting Started guide | Onboarding | OBSERVED: 6 steps | 6-step timeline with clear actions, launch status card, Discord CTA | Redesign |
| Loading states | Feedback during fetch | OBSERVED: mostly none | Skeletons and spinners on shop, account, admin | New (proposed) |
| Error states | Handle API failures | OBSERVED: alerts / silent failures | Inline error panels with retry buttons | New (proposed) |
| Health endpoint | Monitoring | Not present | `GET /api/health` | New (proposed) |

## 16. Explicitly NOT built (honest scope limits)

- **Real online payment processing (Stripe/PayPal)**: needs provider account and keys. The working store flow is order placement + staff payment confirmation. No fake payment screen exists.
- **Email verification, password reset, email receipts**: needs an email provider.
- **Discord OAuth / role sync / bot**: needs Discord app credentials.
- **Deployment/hosting**: the app builds and runs locally; hosting credentials were not provided.
- **Automated in-game item delivery**: fulfilment grants store entitlements in this database; delivering them in-game needs a server plugin/bridge.

## 17. Default test accounts (seeded only on an empty database)

Documented because the seed creates them; change via `.env` (`SEED_*`) before any real use.

| Role | Email | Password | Username |
|---|---|---|---|
| Owner (8) — full admin | `blood@bloodmoney.local` | `BloodPass123!` | `blood` |
| Co-Owner (9) — full admin | `opz_winston@bloodmoney.local` | `OpzWinstonPass123!` | `opz_winston` |
| Player (0) — test account | `player@bloodmoney.local` | `PlayerPass123!` | `demo_player` |

A fresh database seeds only these three accounts and the product catalog. It starts with 0 visits, 0 orders, and no supporters. Owner and Co-Owner have the same full admin permissions. See `README.md` for the current setup and `.env.example` for all seed variables.
