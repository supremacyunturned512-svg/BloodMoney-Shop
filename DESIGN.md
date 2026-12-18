# DESIGN.md — New Design Direction

## 1. Concept

**"Night Shift"** — a dark, editorial storefront for a hardcore survival roleplay community.

- The old site used blood red + black + condensed "Oswald" capitals + emoji everywhere. It looked like a template.
- The new site keeps the name **BloodMoney RP** and the crimson brand cue, but moves to a calmer, premium system: warm ink surfaces, a single crimson accent, gold for status and value, real iconography (Lucide), generous whitespace, and a strong type hierarchy.
- No copied assets from the old repo. New SVG logo mark, new hero image, new layout.

Design traits:
- Confident, minimal, game-community energy without visual noise.
- Content-first: real headings and readable copy, not filler badges or "AI-style" gradients on every card.
- Useful motion only: entrance reveals, hover lifts, cart badge bump, toast stack, order status check animation (inspired by general UI reels, not by BloodMoney footage).

## 2. Brand

- Name: **BloodMoney RP**
- Wordmark: "BloodMoney" in Manrope ExtraBold + "RP" in crimson; logo mark = rounded square with an original droplet/coin-cut monogram (SVG).
- Voice: direct, fair, community-first, no hype words.
- Tagline: "Unturned roleplay. Survive. Grind. Dominate." (kept from the original concept).

## 3. Design tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0a0a0e` | Page background |
| `--bg-elevated` | `#111118` | Header, drawers |
| `--surface` | `#15151d` | Cards |
| `--surface-2` | `#1c1c26` | Inputs, hover |
| `--border` | `rgba(255,255,255,0.08)` | Default border |
| `--border-strong` | `rgba(255,255,255,0.16)` | Hover border |
| `--text` | `#f5f2ee` | Primary text (warm white) |
| `--text-muted` | `#a09eab` | Secondary text |
| `--text-faint` | `#6f6d7a` | Captions, placeholders |
| `--crimson` | `#e63946` | Primary accent, CTAs |
| `--crimson-hover` | `#ff4d5a` | Hover |
| `--crimson-soft` | `rgba(230,57,70,0.12)` | Tint backgrounds |
| `--gold` | `#e9b44c` | Value badges, pending states |
| `--green` | `#3ddc97` | Success / completed |
| `--blue` | `#6aa9ff` | Info / processing |
| `--radius-sm` | `10px` | Buttons, inputs |
| `--radius` | `16px` | Cards |
| `--radius-lg` | `24px` | Hero panels, drawers |
| `--shadow` | `0 20px 50px -20px rgba(0,0,0,0.7)` | Elevated surfaces |

Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Container max width 1200 px with 24 px gutters (16 px on mobile).

## 4. Typography

- Headings: **Manrope Variable** (600–800), tight tracking (-0.02em to -0.03em), balanced line height.
- Body: **Inter Variable** (400–600), 16px base, 1.65 line height.
- Labels/eyebrows: 12px, 600 weight, uppercase, letter spacing 0.08em, muted color.
- Prices: Manrope 700, tabular numbers.
- Both fonts are bundled locally via `@fontsource-variable/*` (no external font request at runtime).

Type scale (desktop → mobile):
- Display 56 → 38 px
- H1 40 → 32 px
- H2 30 → 24 px
- H3 20 → 18 px
- Body 16 px
- Small 14 px, Caption 12px

## 5. Components

### Buttons
- **Primary**: crimson fill, white text, radius 10px, 44px height, subtle inner highlight, hover brightens + 1px lift, active presses down.
- **Secondary**: surface fill with border, text primary.
- **Ghost**: transparent, muted text, hover surface.
- **Danger**: outlined crimson for destructive admin actions.
- **Small**: 36px height for inline actions.
- All have visible `:focus-visible` ring (2px crimson offset 2px), disabled opacity 0.5, loading spinner state replaces label.

### Cards
- Radius 16px, surface background, 1px border, hover: border-strong + translateY(-2px) + shadow.
- Product cards: category eyebrow, name, short description, price row with "/ one-time", feature checklist with check icons, state:
  - Default: "Add to cart".
  - Owned: muted "Owned" chip + disabled button.
  - Locked: "Requires VIP+" hint + disabled button (or still clickable? disabled with visible reason).
  - Featured: 1px crimson/gold gradient border + badge ("Popular", "Best Value", "Max tier").
- Rank cards use an icon tile tinted per tier (silver, teal, violet, gold).

### Inputs
- 44px height, surface-2 background, border, radius 10px, label above, helper text below, error text crimson with icon, error border.
- Validation: on blur; after the first error, live on change. No yelling mid-typing before the field is finished.

### Navigation
- Header: sticky, 64px, translucent elevated background with blur, bottom border. Left: logo. Center: links with active underline pill. Right: server-status pill (desktop), cart button with count badge, account button / dropdown.
- Mobile: logo + cart + hamburger; panel slides down under header with full-width links and account actions.
- Server info strip (desktop, inside header below links row? No — slim row above footer/hero): IP and port chips with copy feedback "Copied".

### Cart drawer
- Right slide-over 420px (100% on mobile), backdrop blur, Escape/backdrop closes, focus moves into drawer, body scroll locked.
- Line items with icon, name, price, remove; footer with total and "Go to checkout".

### Toast stack
- Bottom-right (top on mobile) stack, max 3 visible, slide in + auto dismiss 4s, colored left border by kind, `aria-live="polite"`.

### Modals (admin order detail, mobile nav)
- Backdrop blur, scale-in fade, Escape close, close button, focus trap basics.

### Status pills
- Rounded 999px, tinted background + dot + label. Colors: pending gold, processing blue, completed green, failed/refunded crimson, queued neutral.

## 6. Page layouts

### Home (`/`)
1. **Hero**: full-bleed hero image with dark gradient mask; eyebrow "Unturned Roleplay · In development"; display heading "Survive. Grind. Dominate."; short paragraph; two CTAs (Visit the store — primary, Join the Discord — secondary); server-status and launch chips below.
2. **Stats band**: 4 items (Website visits, Members, Game, Launch target) with odometer-style reveal on scroll (general UI idea, simple count-up).
3. **"Why BloodMoney"**: 4 value cards with icons (Built from experience, Community first, Custom systems, Fair staff).
4. **Featured store preview**: 3 rank cards pulled from live products API (VIP, VIP+, MVP or top 3), link "Open the full store".
5. **What we're building**: 6 feature items in 2-column list with icons.
6. **Getting started mini-steps**: 3 steps + link.
7. **Final CTA** panel: Join Discord / Read the rules.

### Shop (`/shop`)
- Page header: eyebrow "Store", H1 "Support the server. Look the part.", one-line explanation of manual payment confirmation process (honest and clear).
- Leaderboard row: "Top supporter" card + "Recent supporters" list.
- Sticky-ish category tabs with product counts + search input.
- Ranks: 4-column grid on desktop (2 on tablet, 1 on mobile). Upgrades & Vault: stacked horizontal rows (from → to, price, requirement, button). Donate: centered card with amount input, preset chips ($5 / $10 / $25 / $50), min $1 max $1000.
- Login prompt banner when signed out: "Sign in to purchase and unlock upgrades."

### Checkout (`/checkout`)
- Two columns: left = order form (delivery: self / gift; Steam64 notice; notes textarea; how payment works info panel), right = order summary card (items, total, "Place order" button).
- States: loading, error alert, empty cart.

### Order detail (`/orders/:code`)
- Status header with pill, code, timeline: Order placed → Payment confirmed → Processing → Delivered. Each step shows state.
- Items, total, recipient, notes. Back to account/store.

### Account (`/account`)
- Header with avatar initial, username, role badge, member since.
- Tabs: Overview / Orders / Feedback / Security.
- Overview: profile edit fields (in-game name, Steam64), owned items chips, quick links.
- Orders: list cards; click → order detail.
- Feedback: form (type select, textarea) + own feedback list.
- Security: change password form + logout button.

### Admin (`/admin`)
- Header with role badge. Stats row (5 cards).
- Tabs: Orders / Feedback / Gift codes (staff ≥ 2) and Products / Users (super admin ≥ 9).
- Orders: toolbar (search, status filter, refresh), table (code, buyer, total, order status, payment, date, view) → detail modal with action buttons.
- Mobile: table scrolls horizontally.
- All actions call API, show toast, refresh data.

### Public content pages
- Consistent page header component (eyebrow, H1, lead).
- About: story + 4 philosophy cards + 4 build cards + CTA.
- Staff: leadership cards (2 large) + team grid (3), click opens accessible detail panel.
- Rules: intro + 5 accordions (all closed except first open), each numbered list.
- Getting Started: 6-step vertical timeline with numbered nodes and actions; server status card.

## 7. Motion

- Duration 150–300ms, ease `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Page sections: fade-up on scroll via IntersectionObserver, 8px travel, staggered 60ms (max 6 items).
- Reduced motion: `prefers-reduced-motion: reduce` disables transforms, count-up, and smooth scroll.
- Cart badge bump 250ms. Toast enter 200ms / exit 150ms. Order success check draws in 300ms.
- No parallax, no looping background animation.

## 8. Accessibility

- Semantic landmarks: header, nav, main, footer.
- Skip-to-content link.
- All controls are real `<button>`/`<a>`/`<input>` with labels.
- Contrast: body text ≥ 7:1 on `--bg`; muted text ≥ 4.5:1; crimson on dark used for large text or with white text on crimson.
- Visible focus ring everywhere.
- Dialogs: `role="dialog"`, `aria-modal`, Escape closes, backdrop click closes, focus returns to trigger.
- Tabs: `role="tablist"`, `aria-selected`, arrow key support optional (buttons are focusable).
- Toasts: `aria-live`.
- Forms: `aria-invalid`, `aria-describedby` for errors, no color-only status (pills include text).
- Animations respect reduced motion.

## 9. Responsive summary

| Width | Layout |
|---|---|
| < 640px | Single column, hamburger nav, full-width drawer, stacked product cards, 2-col stats |
| 640–899px | 2-col product grids, 2-col stats, compact tables |
| 900–1199px | Full desktop nav, 3-col rank grid where space allows |
| ≥ 1200px | 1200px container, 4-col rank grid, two-column checkout/account layouts |

## 10. What changed vs. the old visual identity

| Old | New |
|---|---|
| Black + blood red + Oswald uppercase everywhere | Warm ink surfaces, crimson accent, Manrope + Inter |
| Emoji as icons | Lucide SVG icons; original SVG logo mark |
| Modal-for-everything | Real routes for login, account, checkout, order detail; drawers for cart/menus |
| Hardcoded placeholder stats and IP | Live stats (members, visits) and env-configured IP |
| `alert()` and dead-end states | Toasts, inline errors, skeletons, empty states |
