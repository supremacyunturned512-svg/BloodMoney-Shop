# Testing and Verification

## Automated checks (run on 2026-12-18)

| Command | Result |
| --- | --- |
| `npm run typecheck` (`tsc --noEmit` + server tsconfig) | Passed, exit 0 |
| `npm run build` (`tsc`, `vite build`, server `tsc`) | Passed, exit 0; `dist/` and `server-dist/` built |
| `npm test` (`node --import tsx --test server/tests/api.test.ts`) | 14/14 passed, 0 failed |

### API test groups (in-memory SQLite, real Express app over HTTP)

1. Health, public config, seeded catalog (11 products, prices, no `requires_key` on any item).
2. Fresh shop starts at zero: top supporter `null`, recent supporters empty, visitors 0, members 3; `POST /api/visit` increments 1 then 2; registration raises member count by 1.
3. Registration validation, duplicate email/username, session cookie, logout.
4. Login errors do not reveal whether an email exists.
5. Seeded player login; admin API returns 403 for players; profile update cannot change role.
6. Order validation: empty cart; direct purchase of MVP and MVP+ without prior ranks succeeds; donation minimum/maximum ($100 max accepted at 10000 cents, 10001 rejected); unknown item; duplicate; client price/name tampering ignored; player cannot complete own order; admin confirm → complete grants VIP and not donation-only items; duplicate ownership rejected; repeat complete rejected.
7. Upgrade chain, complete → refund, fail → reopen, unpaid complete rejected, supporter totals from paid + completed only, order access control, admin search/filter.
8. Gift orders: Steam64 validation, recipient gets item, buyer does not, gift to owner rejected, unlinked Steam64 becomes Manual Required with note.
9. Profile update, Steam64 validation, password change, old session invalidated, new password login.
10. Feedback submission, validation, own list, player blocked from admin, admin status workflow.
11. Roles: staff (2) blocked from products/users/roles; Owner (8) and Co-Owner (9) both have full access (orders, suggestions, products, users, role changes); both seeded accounts exist with roles 8 and 9; user list includes order count and total paid; invalid role and self-role change rejected.
12. Gift codes: staff generation, count/product validation, single use, ownership check without consuming code, used-code delete blocked, unused delete allowed.
13. Product management: validation, price edit reflected in store and new orders, deactivation hides product and blocks checkout, restore.
14. Login rate limit returns 429 after repeated failures.

## Manual / server checks (production build, `node server-dist/index.js` on 127.0.0.1:8787)

- Fresh database after deleting `data/bloodmoney.db`:
  - `GET /api/shop/overview` → `{"topSupporter":null,"recentSupporters":[],"stats":{"visitors":0,"members":3}}`.
  - `GET /api/products` → all 11 products have `requires_key: null`; `GET /images/logos/bm-default.webp` → 200.
  - Login as `blood@bloodmoney.local` → user role 8, username `blood`.
  - Login as `opz_winston@bloodmoney.local` → user role 9, username `opz_winston`; `/api/admin/products` → 200 and `/api/admin/users` → 200 for both accounts.
- Browser checks with the Local browser at 1366×900 (Chrome):
  - Home: header logo image loads (`/images/logos/bm-christmas.webp` for Dec 18); stats show Website visits 0 and Registered players 3 on the clean DB; "A lot of custom items." text is shown on the Custom everything card.
  - Fresh incognito tab opened the site: the visit counter incremented (0 → 1), and the home page DOM showed `1 | Website visits`. After the `src/lib/visits.ts` fix (the home page now waits for the visit call before showing stats), a second fresh incognito tab raised the API count to 2 and the home page DOM showed `2 | Website visits` on first load. The header logo is 46×46px and loads `/images/logos/bm-christmas.webp`.
  - Staff page: cards show Blood (Owner), Opz Winston (Co-Owner), then three cards with no names and no personal initials for Server Director, Assistant Director, and Head Admin; their bio/responsibility/contact text remains. "Mellow", "Shark", "Harry", and "JJ" do not appear on the page.
  - Shop (signed out): Top supporter shows "No supporters yet. Be the first."; Recent supporters shows "Completed purchases will appear here."; ranking cards show "Sign in to buy" (not "Locked").
  - Shop search: typing "vault" on the default Rank packages tab returns "4 results for “vault”" with the four Vault rows grouped under "Vault upgrades"; the Search button shows the same result; a nonsense query shows "No items match". Search works across all categories.
  - Donate tab: presets are $5 / $10 / $25 / $50 / $100; entering 150 and adding shows "The maximum online donation is $100."; entering 100 adds a $100 donation to the cart; hint reads "Minimum $1 · Maximum $100 · One-time"; `max` attribute is 100.
  - Cart toast: the "$100.00 donation added to your cart." toast appears with its viewport centered horizontally at the top of the screen (top 16px, viewport width 420px, centered in the 1366px window).
  - Signed in as Blood (`blood@bloodmoney.local`): login redirects to `/account`. On the Shop, all four rank cards and all upgrade/vault rows show "Add to cart"; zero locked notes appear.
  - Admin panel as Blood: stats are Orders 0, Revenue $0.00, Pending 0, Members 3, Open feedback 0; tabs are Orders, Feedback, Gift codes, Products, Users; lead says full access. Users tab shows demo_player (Player), opz_winston (Co-Owner), blood (Owner), with Items, Orders, Total paid columns and "View orders" buttons.
  - Logout: account menu "Log out" opens a "Confirm logout" modal with Cancel and "Hold to log out" and text asking the user to hold for about two seconds. A short hold followed by release did not log out (`/api/auth/me` stayed 200). A hold of about 1.8 seconds logged out (`/api/auth/me` became 401), closed the modal, returned to `/`, and showed "Sign in".
  - A full-height screenshot of Home and the Admin Users tab was viewed. Other screens were checked through the DOM, accessibility snapshot, or evaluated text, not by screenshot.

## Not verified / not built

- Real payment processor (no card is charged online; staff confirm payments manually).
- Email, Discord bot, or in-game plugin delivery.
- Mobile viewport layout was not checked in this session.
- Hold-button visual progress mid-hold was not captured in a screenshot (the hidden browser throttles rendering; the short-hold cancellation and full-hold logout were verified through API session state).
- The final build containing the visit-race fix and 46px logo was typechecked, built, started, and checked in a fresh incognito browser tab (DOM and API both showed 2 visits). Tests were not re-run after the frontend-only visit fix (no server code changed); the API suite passed before it. The header logo was viewed at 40px in a screenshot before the 46px size change; the 46px size was measured in the DOM, not screenshotted again.
- No browser automation, unit tests for React components, or load tests are included in the repository.
