# Reading Room — The Design Journey

> *A quiet, well-lit reading room is a craft of small, patient details — a seat kept warm, a fee
> gently reminded, a lamp left on till the last aspirant leaves. This product looks after the ledger
> so the owner can look after the room.*

This document tells the story the 23 screens are built to tell — the journey of a study-hall, its
owner, its readers, and the platform itself — and the design thinking that shapes each stage.

---

## The people in the story
- **Rohan Kulkarni** — owner of *Kutir Reading Room*, Koramangala, Bengaluru. Runs ~104 seats across
  four halls, mostly UPSC & CA aspirants.
- **Aarav, Priya, Sneha, Aditya…** — the readers. They rent a seat, on a shift, on a plan, and pay
  in ₹ (mostly UPI).
- **The super-admin** — the platform operator who onboards new libraries and verifies them for
  compliance.

---

## Act I — Arriving (Authentication)
**Screens: Login → Forgot password → Reset password**

The first impression sets the tone: not a generic SaaS login, but an **editorial split** — a literary
left panel with a manifesto and a pull-quote, and a calm sign-in form on the right. The message
*"Quiet spaces, beautifully managed."* promises the same care to the owner that the reading room gives
its readers.

- **Journey beat:** confidence and calm before work begins.
- **Design intent:** Fraunces display type + paper texture establish the brand in the first second.
  Recovery flows (forgot/reset) resolve into gentle confirmation states, never alarm.

## Act II — The morning glance (Overview)
**Screen: Dashboard**

Rohan opens the console with his morning chai. In one screen he learns *money in and out, seats filled,
members due.* KPI numbers **count up** as the page settles; the cash-flow curve, occupancy bars, and
payment-mode split draw in. A membership cluster flags who's *expiring in 7 days* — tomorrow's work,
surfaced today.

- **Journey beat:** situational awareness in ten seconds.
- **Design intent:** big tabular serif numbers = a "quiet dashboard" that reads like a printed report,
  not a cockpit. Period chips let him zoom from Today to Year.

## Act III — Setting the stage (Library)
**Screens: Rooms & seats → Shifts → Plans**

Before readers can be seated, the room must exist in the system. Rohan lays out his **halls and seats**
(the interactive seat map is the heart of the product — every tile is a real chair, color-coded
Free / Occupied / Maintenance / Inactive, a pulse on the occupied ones). He defines **shifts**
(Morning 6–12, Night 10–5, 24×7) — because one seat earns twice when two readers share it across the
day. Then **plans** combine a room + a shift + a duration into a price.

- **Journey beat:** the owner models his physical space as data.
- **Design intent:** the seat map turns an abstract inventory into something tactile and glanceable —
  hover to see who sits there, click to edit. Plans use the same "Most popular" pricing language the
  customer will later see, keeping the two sides of the product coherent.

## Act IV — Filling the room (People)
**Screens: Enquiries → Members → Member profile → Register → Allocate**

A walk-in becomes a **lead** on the Enquiries board, moves New → Contacted → **Converted**, and
crosses over into a **member** via the Register form. From the **member profile** Rohan manages their
subscriptions, records payments, prints a **digital ID**, and handles **KYC** (masked by default,
revealed only with an audit trail — trust built into the UI). Finally, **Allocate** is where person
meets place: pick a free seat, pick a member, assign — or, when the hall is full, gracefully **join the
waitlist**.

- **Journey beat:** stranger → lead → member → seated reader.
- **Design intent:** a single, legible pipeline. The 3-column Allocate workspace makes a multi-variable
  decision (room × seat × shift × member) feel like one calm motion. Privacy and audit are visible, not
  buried — respectful of the reader's data (DPDP-aware).

## Act V — Keeping the lights on (Money)
**Screens: Outstanding dues → Expenses**

The unglamorous, essential middle of running a business. **Dues** are grouped into **aging buckets**
(0–30 / 31–60 / 60+) so Rohan chases the oldest first; **Expenses** track rent, power, tea, and
marketing against monthly totals.

- **Journey beat:** the business stays solvent.
- **Design intent:** rose is used sparingly and precisely — only for money owed and overdue aging — so
  it *means* something. Recording a payment is one click from where the debt is shown.

## Act VI — Being found (Growth)
**Screens: Gallery → Public page settings → Public library page**

Growth means new readers. Rohan curates a **photo gallery**, configures his **public page** with a
live side-by-side preview, and publishes a **brand-forward landing page** — warm hero, honest pricing,
amenities, an auto-scrolling gallery, and an enquiry form that feeds straight back into Act IV.

- **Journey beat:** the loop closes — the public page generates the enquiries the pipeline consumes.
- **Design intent:** the customer page drops all app chrome and turns up the editorial warmth. It's the
  only screen a prospective reader ever sees, so it carries the brand at full volume. "Owner sign-in"
  in the footer is the quiet door back into the console.

## Act VII — Trust & housekeeping (System · Admin)
**Screens: Notifications → Audit log → Profile & settings → Create tenant → Verify libraries →
Compliance detail**

Automation and accountability. **Notification templates** send expiry reminders and receipts over
WhatsApp/SMS/email with variable chips and a live preview. The **audit log** records every action —
an immutable trail. **Settings** hold the library and owner identity. And for the platform operator, a
super-admin arc — **create a tenant**, then **verify** it against submitted documents in a
**compliance queue** — is how new libraries safely join the network.

- **Journey beat:** the system runs itself, and can be trusted to.
- **Design intent:** everything that changes money, seats, or identity leaves a visible record.
  Compliance is treated as a first-class workflow, not an afterthought.

---

## The design system, in one breath
Warm **paper** surfaces and evergreen **ink**, **ochre** for highlights, hairline rules and generous
whitespace instead of heavy borders, a barely-there paper grain, **Fraunces** for anything that speaks
and **Inter** for everything that works, tabular numerals on every rupee, and motion that is elegant
and never bouncy (rise-in, count-up, ink-underline, the animated sidebar bookmark) — all of it in full
light and dark, and all of it honoring reduced-motion. The feeling to preserve above all: **calm
focus.** The interface should be as quiet as the room it manages.

## Recommended build order (if implementing from scratch)
1. Tokens + theme (`theme.css` → Tailwind/shadcn) and the **AppShell** layout.
2. Dashboard (proves tokens, charts, motion).
3. Library (Rooms/seat map, Shifts, Plans) — the data backbone.
4. People (Members table → profile → Register → Allocate) — the core workflow.
5. Money, then Growth (incl. the public page).
6. System & Admin.

Each screen's mock data shape and interactions are in its `*.dc.html` logic class; exact tokens and
per-screen specs are in `README.md`.
