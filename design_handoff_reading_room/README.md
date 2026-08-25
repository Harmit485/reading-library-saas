# Handoff: Reading Room — Study-Hall Management SaaS

## Overview
**Reading Room** is a management platform for reading-library / study-hall owners in India
(think Koramangala, Bengaluru — UPSC & CA aspirants renting seats by shift). This bundle is
the complete front-end design reference: **23 screens** across three surfaces —

1. **Owner console** (authenticated app with sidebar shell) — the day-to-day operating system.
2. **Public library page** (brand-forward, no app chrome) — the customer-facing landing page.
3. **Super-admin console** — tenant onboarding + compliance verification.

The visual system is **"Reading Room" — editorial · paper & ink · calm focus**: warm paper
surfaces, evergreen ink, ochre highlights, Fraunces (serif) for display + Inter for UI, subtle
paper-grain texture, hairline rules, and quiet motion. Full light + dark themes.

---

## About the Design Files
The files in `design_files/` are **design references created in HTML** — prototypes that show the
intended look, layout, copy, and interaction behavior. **They are not production code to copy
verbatim.** Each screen is a "Design Component" (`*.dc.html`) that runs on a small runtime
(`support.js`) and is authored with **inline styles that reference CSS custom properties** defined
in `theme.css`.

**Your task:** recreate these designs in the target codebase using its established patterns and
libraries. The design maps cleanly onto **React + Tailwind + shadcn/ui + Recharts** (the tokens in
`theme.css` are already in shadcn's `hsl(var(--token))` convention — drop them into
`tailwind.config` / `globals.css` almost as-is). If no codebase exists yet, React + Vite +
Tailwind + shadcn/ui is the recommended stack. Do **not** ship the `.dc.html` files or `support.js`.

> **Scope note:** UI only. There is no backend, auth, or database — all data is mock/in-component.
> Wire it to real APIs during implementation.

---

## Fidelity
**High-fidelity (hifi).** Final colors, typography, spacing, radii, shadows, copy, and interactions
are all intentional and should be reproduced faithfully using the codebase's component library.
Recreate pixel-for-pixel where practical; the exact token values are listed under **Design Tokens**.

---

## Reading the design files
- Ignore the `<x-dc>`, `<helmet>`, `support.js`, and `{{ ... }}` template syntax — that's the
  prototype runtime.
- **Markup + inline `style="..."`** = the real layout & styling to reproduce.
- The **logic class** (`class Component extends DCLogic`) at the bottom of each file contains the
  mock **data arrays**, **state**, and **handlers** — read it to see the data shape and interactions
  each screen needs.
- `style-hover` / `style-active` / `style-focus` attributes = the `:hover` / `:active` / `:focus`
  styles for that element.

---

## Global App Shell (`components/AppShell.dc.html`)
Wraps every authenticated screen. Recreate as a layout component.

- **Left sidebar** (262px expanded, 76px collapsed; `hsl(var(--sidebar))` bg, 1px right border).
  - Header: 34px rounded-9px evergreen tile with `book-open` icon + wordmark "Reading Room" /
    "KORAMANGALA" eyebrow.
  - **Grouped nav** with uppercase group labels (Overview · Library · People · Money · Growth ·
    System · Admin). Items: icon + label, radius 10px, 13.5px/500.
  - **Active item**: `hsl(var(--primary)/0.10)` bg, primary text, weight 600, PLUS a **signature
    ochre "bookmark" tab** — a 6×22px shape pinned to the item's left edge, notched with
    `clip-path: polygon(0 0,100% 0,100% 100%,0 100%,45% 50%)`, that animates (`top` transition)
    between items. This is a required brand detail — not a generic accent bar.
  - Collapsing hides all labels (icons only, centered).
  - **Profile menu** pinned at the bottom: 36px round avatar "RK" (ochre tint), name "Rohan
    Kulkarni" / "Owner · Koramangala", opens an upward popover (My profile / Settings / Sign out).
- **Header** (64px, `hsl(var(--card))`, 1px bottom border): panel-left toggle, page title
  (Fraunces 19px), flexible search input (max 280px, `search` icon), notifications bell (with an
  ochre unread dot), and the **dark-mode toggle** (`moon`/`sun`).
- **Mobile (< 960px):** sidebar becomes a fixed **off-canvas drawer** (translateX, 0.3s ease) with
  a scrim overlay; the header toggle opens/closes the drawer instead of collapsing.
- **Dark mode:** toggle adds/removes `.dark` on `document.documentElement`; persisted in
  `localStorage['rr-theme']` (`'light'`/`'dark'`). Read on mount to avoid a flash.

Icons throughout are **Lucide** (`lucide-react` in the target). Names are in the `data-lucide="..."`
attributes.

---

## Screens / Views

### AUTH (no shell)
1. **Login** (`Login.dc.html`) — Editorial split. Left panel (`--muted` bg, paper grain): wordmark,
   "A quiet manifesto" ochre eyebrow, big Fraunces headline **"Quiet spaces, _beautifully_ managed."**
   (one word italic in `--primary`), manifesto paragraph, ochre-ruled pull-quote. Right: sign-in form —
   email, password with show/hide eye toggle, "Keep me signed in" custom checkbox, primary "Sign in"
   button, divider, "Continue with Google" (multi-color Google glyph), "Create an account" link.
   Left/right stack on narrow widths (flex-wrap). Sign in → Dashboard.
2. **Forgot password** (`ForgotPassword.dc.html`) — Centered card, wordmark above. Single email field
   + "Send reset link". On submit swaps to a calm confirmation state (green `mail-check` circle,
   "Check your inbox"). "Back to sign in" link.
3. **Reset password** (`ResetPassword.dc.html`) — New + confirm password (shared show/hide),
   **live strength meter** (4 bars + label: Too short/Weak/Fair/Good/Strong scored on length + case
   + digit + symbol), mismatch error state, success state ("Password updated").

### OVERVIEW
4. **Dashboard** (`Dashboard.dc.html`) — Greeting header ("Good morning, Rohan.") + period chips
   (Today/Week/Month/Quarter/Year, segmented). Four **KPI cards** (Revenue / Expenses / Net profit /
   Outstanding dues) — icon tile, uppercase label, **big Fraunces tabular number that counts up on
   load** (~1.1s ease-out via rAF), delta pill (↑/↓, green good / rose bad) "vs last month".
   Charts: **cash-flow area chart** (2 series, soft gradient fills, gridlines), **occupancy-by-shift**
   rounded horizontal bars (animated widths), **payment-mode** horizontal stacked bar + legend
   ("value% — name"). **Membership-now** stat cluster (active members/subs, new, waitlisted,
   expiring 7d/30d) + quick-action buttons.
   > Charts are hand-built themed SVG in the prototype — in the codebase implement with **Recharts**
   > using `--chart-1..5`. Give every chart wrapper an explicit height.

### LIBRARY
5. **Rooms & seats** (`Rooms.dc.html`) — Grid of room cards (icon tile, gender chip Any/Ladies/Gents,
   "rows × cols · N seats", occupancy bar + "% full"). Clicking a room opens its **seat map**: grid of
   square seat tiles color-coded **Free** (green) / **Occupied** (evergreen, with a pulsing dot) /
   **Maintenance** (amber) / **Inactive** (grey); a **legend with live counts**; a **hover tooltip**
   (floating, follows cursor) showing seat + occupant; and a **click-to-edit seat popover** (status
   select + Window/Plug/Locker toggles). "Add room" modal (name, gender policy chips, rows × cols).
6. **Shifts** (`Shifts.dc.html`) — Cards (ochre clock tile, name, time range, days badge, Edit /
   Deactivate). "Add shift" modal (name, start/end time, day chips).
7. **Plans** (`Plans.dc.html`) — Plan cards: name, "room · shift · duration", **big ₹ price in
   Fraunces/primary**, check-list features, "Most popular" ribbon on one, Edit-on-hover. Below: dashed
   "Add a plan" form (name, room, shift, duration, price, joining fee, deposit).

### PEOPLE
8. **Enquiries** (`Enquiries.dc.html`) — Leads pipeline. **Board view** = 4 columns (New / Contacted /
   Converted / Lost) of cards (avatar, name, phone, interested plan·shift, italic note, follow-up date,
   "Convert →" on New/Contacted). **List view** toggle (segmented). "Add enquiry" modal.
9. **Members** (`Members.dc.html`) — Data table: search + status filter chips
   (All/Active/Expiring/Overdue/Inactive); columns Member (avatar initials + id/email), Plan,
   Seat·Shift, Status pill (dot + label), Dues (**rose when > 0**), Joined; row hover → member profile;
   empty state; pagination footer. "Register member" CTA.
10. **Member profile** (`MemberProfile.dc.html`) — Header (avatar, name, id, mobile, Edit).
    3-card row: **Photo** (placeholder + Recapture), **Digital ID** (QR grid + "Download ID card PDF"),
    **KYC** (masked Aadhaar `XXXX XXXX 4821` + "Reveal (audited)" toggle + audit note). **Subscriptions**
    list (plan, dates, ₹, status pill, Pause/Renew action). **Payments** (record-payment form: amount +
    mode; then history rows with mode icon + "Receipt"). **Privacy** card (Export JSON / Erase personal
    data — danger styling). Edit-member modal.
11. **Register member** (`MemberForm.dc.html`) — Sectioned form (numbered 1/2/3): Personal details
    (name, mobile with **inline validation error style**, email, gender, DOB) + a "student" toggle that
    reveals dynamic fields (preparing-for, institute); Plan & shift (plan select, start date, shift
    chips); Photo capture + ID upload dropzones. **Sticky bottom save bar** (Cancel / Save member).
12. **Allocate seat** (`Allocate.dc.html`) — 3-column workspace. LEFT: room chips + seat matrix
    (only Free seats clickable → selected = ochre). MIDDLE (sticky): shift + plan selects, live
    **Seat → Member** summary, "Allocate seat" button that **falls back to "Join waitlist"** when the
    room is full (24×7 zone). RIGHT: searchable member list with status tags; click to select.

### MONEY
13. **Outstanding dues** (`Dues.dc.html`) — Summary tiles (Total / 0–30 / 31–60 / 60+). Filter chips.
    Table: member, plan, **owed (rose)**, days overdue, aging **bucket pill** (ochre→warning→rose),
    "Record payment".
14. **Expenses** (`Expenses.dc.html`) — Total/Rent/Utilities tiles. Left: "Add an expense" form
    (date, category, amount, mode, note). Right: category filter chips + ledger table
    (date, category chip, mode, note, amount right-aligned).

### GROWTH
15. **Gallery** (`Gallery.dc.html`) — Upload dropzone; reorderable thumbnail grid (drag handle, delete,
    caption input); **auto-scrolling marquee preview** (pauses on hover). Images are striped
    placeholders in the prototype — swap for real uploads/`<img>`.
16. **Public page settings** (`PublicPageSettings.dc.html`) — Left editor (library name, tagline, about,
    address, hours, **amenities checklist**, **plans-to-feature** checkboxes, show-enquiry toggle) with a
    **live side-by-side "browser" preview** that updates as you type/toggle.
17. **Public library page** (`PublicPage.dc.html`) — Customer landing, **no app chrome**. Sticky nav
    (Plans/Amenities/Gallery/Enquire + "Book a seat" + theme toggle). Warm hero
    **"A quiet corner for _deep, patient_ work."** + CTAs. Info-tile row (address / hours / seats
    available today). 3 pricing cards (Daily / **Monthly "Most popular"** / Quarterly, feature lists).
    Amenities grid (8, icons). Auto-scrolling photo gallery marquee. Enquiry form (name, phone,
    preferred shift, message). Footer with **"Owner sign-in"** → Login. Anchor-scroll nav.

### SYSTEM
18. **Notifications** (`Notifications.dc.html`) — Template list (left, with On/Off badges) + editor
    (right): channel (WhatsApp/SMS/Email), Enabled toggle, subject, message body, **variable chips**
    (`{member_name}`, `{plan}`, `{seat}`, `{expiry_date}`, `{amount}`, `{receipt_url}`, `{upi_link}`)
    that insert into the body, **live preview** with variables filled, "Send test to me" / "Save".
19. **Audit log** (`Audit.dc.html`) — Search + category filter chips; table (timestamp, actor,
    monospace action pill colored by category, entity, details); "Export CSV".

### SETTINGS / ADMIN
20. **Profile & settings** (`Settings.dc.html`) — 2×2 cards: Logo (dropzone/upload), Library details
    (name, address, phone, email, GSTIN, PAN), Owner profile, Change password.
21. **Create tenant** (`CreateTenant.dc.html`, super-admin) — Numbered sections: Library (name, city,
    subdomain with `.kutir.in` suffix), Owner, Plan & limits (tier chips, max seats, trial days).
22. **Verify libraries** (`VerifyLibraries.dc.html`, super-admin) — Pending/Verified/Rejected tiles +
    queue table (library, owner, city, submitted, status pill, "Review →").
23. **Compliance detail** (`ComplianceDetail.dc.html`, super-admin) — Library header + status.
    Document rows (GST cert, PAN, rental agreement, fire NOC — preview thumb, meta, per-doc Approve/Reject).
    Sticky decision panel: reviewer notes + "Approve & verify" / "Reject submission".

---

## Interactions & Behavior
- **Entrance:** `rise-in` (opacity + 10px translateY, 0.55s cubic-bezier(.22,.61,.36,1)) with per-item
  stagger (`animation-delay` ~55–70ms × index) on cards/lists/grids.
- **KPI count-up** on load; charts fade/draw in.
- **Links:** "ink-underline" that sweeps 0→100% width on hover (`.ink-link`).
- **Buttons:** hover -1px lift, active back to 0; primary hover = `--primary/0.92`.
- **Sidebar active bookmark** animates between items; **skeletons** shimmer; **public gallery** is a
  horizontal marquee that pauses on hover.
- **Toggles/switches:** 40×23 track, 18px knob sliding on `left`, primary when on.
- **Modals:** scrim (`hsl(40 20% 5% / 0.5)`) + `fade-in`; dialog `rise-in`; click-scrim to close,
  stopPropagation on the dialog.
- **All motion must honor `prefers-reduced-motion: reduce`** (disable transforms/animations — see the
  media query in `theme.css`).
- **Responsive:** sidebar → mobile drawer < 960px; card grids use `repeat(auto-fit/fill, minmax(...))`;
  3-column workspaces collapse on narrow widths.
- **Accessibility:** WCAG-AA contrast, visible 2px `--ring` focus rings (`:focus-visible`), keyboard nav.

## State Management (per screen — all local UI state; wire to real data later)
- **AppShell:** `collapsed`, `drawerOpen`, `dark`, `profileMenuOpen`, `isMobile` (resize listener).
- **Dashboard:** count-up progress `p` (0→1), selected `period`.
- **Rooms:** `selectedRoom`, `seatPopover`, `hoverSeat {label,occupant,x,y}`, `addOpen`, seat `extras`.
- **Members / Dues / Expenses / Audit:** `filter` (chip), `query` (search) → derive filtered rows.
- **Enquiries:** `view` (board/list), `addOpen`.
- **Allocate:** `room`, `seat`, `member`, `query`; "full" room → waitlist branch.
- **Login:** `showPassword`, `keepSignedIn`. **Reset:** `pw`, `pw2`, `show`, `done` (+ strength score).
- **MemberProfile:** `revealed` (KYC), `editOpen`. **MemberForm:** `student`, `shift`.
- **PublicPageSettings:** `name`, `tagline`, `about`, `amenities{}`, `plans{}`, `enquiry` (drive preview).
- **Notifications:** `activeTemplate`, `enabled`, `body` (drive preview).
- **PublicPage:** `dark`.

## Design Tokens
All tokens live in **`design_files/theme.css`** as HSL CSS variables under `:root` (light) and `.dark`.
Consume with `hsl(var(--token))` (opacity via `hsl(var(--token) / 0.1)`). Drop straight into
Tailwind/shadcn.

**Light (key values):** background `42 40% 97%` · foreground `40 12% 13%` · card `40 40% 98%` ·
muted `40 22% 93%` · muted-foreground `40 8% 38%` · border `38 22% 86%` · ring `158 33% 27%` ·
**primary (evergreen #2E5D4E)** `158 33% 27%` · destructive (rose) `0 42% 49%` · success `148 28% 36%` ·
warning `35 55% 48%` · **ochre (#C08A3E)** `33 52% 50%` · charts `--chart-1..5`. Dark theme is the
`.dark` block (warm espresso bg `40 20% 7%`, warm off-white text, brightened primary/ochre).

- **Radius:** `--radius: 0.875rem` (cards); inputs/buttons ~10–11px; pills 20px.
- **Shadows:** `--shadow-paper`, `--shadow-paper-lg` (both defined per theme).
- **Type:** **Fraunces** (Google, opsz 9..144, weights 400–700 + italics) for display / wordmark /
  big numbers; **Inter** (400–700) for UI/body. Use `font-variant-numeric: tabular-nums` on every
  money value & stat (`.tnum`).
- **Texture:** `.paper-grain` — fractal-noise SVG overlay, ~0.35 opacity, `multiply` (light) /
  `screen` (dark).
- **Motion:** `@keyframes rise-in, fade-in, shimmer, pulse-dot, marquee` in `theme.css`.

## Assets
- **Icons:** Lucide (`lucide-react`). Icon names are in `data-lucide="..."` attributes.
- **Fonts:** Fraunces + Inter via Google Fonts (`@import` at top of `theme.css`) — self-host or use
  `next/font` in production.
- **Images:** none real — photos (gallery, member photo, ID scan, doc previews) are **striped SVG /
  diagonal-stripe placeholders** with monospace labels. Replace with real uploads/CDN images.
- **QR / logo:** placeholder grid / book-open glyph — swap for a real QR library and the tenant's logo.
- **Data:** realistic Indian mock data (names like Aarav Iyer / Priya Menon, ₹ amounts with lakh
  grouping, Koramangala/Bengaluru, UPSC & CA aspirants, KTR-#### member ids). Indian ₹ formatting uses
  the 2-2-3 grouping — see the `inr()` helper in several logic classes.

## Files
`design_files/` contains: `theme.css` (all tokens), `support.js` (prototype runtime — reference only),
`components/AppShell.dc.html` (shell), and one `*.dc.html` per screen listed above. Open
`Showcase.dc.html` for the index that links to every screen. `DESIGN_JOURNEY.md` (in this folder)
narrates the end-to-end product journey.
