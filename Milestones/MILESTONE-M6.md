# M6 — Owner Dashboard & Analytics

**Status: complete and runtime-verified** (API + browser). Builds on M0–M5.

## Approach: useful first, then modern

Each transactional module exposes the aggregates it owns via its public read API
(no module reaches into another's collections); a `DashboardService` in
service-core composes them into one payload and caches it in **Redis (60s TTL,
tenant-keyed)**. The UI is a glass + Recharts dashboard over that correct data.

## What was built

### Module read APIs (aggregation each module owns)
- **`BillingQuery`** — revenue in a date range, payment-mode split, daily
  revenue, total outstanding.
- **`ExpenseQuery`** — approved-expense total and daily series in a range.
- **`MembershipQuery`** (extended) — `membershipStats` (active members / active
  subs / new-this-month / expiring 7 & 30 / waitlist) and active allocations by
  shift.
- **`LibraryQuery`** (extended) — active-seat count and shift list (occupancy).

Range queries use inclusive `@Query` `$gte`/`$lte` on ISO-string dates (the M4
lesson), so exact-day and month ranges are correct.

### DashboardService (service-core)
Composes: **Financial** (revenue/expenses/net for Today/WTD/MTD/YTD, payment-mode
split, outstanding), **Membership** KPIs, **Occupancy** (active seats, per-shift
%, overall %), and a **30-day cash-flow** series. Cached in Redis 60s per tenant
(`dash:{tenantId}`), with an `invalidate()` hook for write-driven eviction.
Endpoint: `GET /api/dashboard`.

### Frontend (glass + Recharts)
- Headline KPI cards (Revenue/Expenses/Net MTD, Outstanding → dues).
- Revenue by period (Today/Week/Month/Year).
- **Cash flow** area chart (revenue vs expense, 30 days).
- **Payment-mode** donut (MTD).
- **Occupancy by shift** bar chart (+ overall %).
- Membership KPIs + actionable "expiring in 7/30 days"; quick actions.

## Verified (2026-07-05, tenant `book-nook`)
- `GET /api/dashboard`: Revenue MTD ₹500 / YTD ₹900 (the backdated June payment
  correctly excluded from MTD but present in YTD & the June cash-flow bar);
  Expenses MTD ₹10,200; Net −₹9,700; mode split {CASH: 500}; outstanding ₹300;
  membership {activeMembers 1, activeSubs 1, new 1, expiring30 1, waitlist 0};
  occupancy 1/12 Full Day = 8%, overall 3%; 30-day cash flow with June-30 &
  July-5 non-zero days.
- Redis `dash:{tenantId}` key present with ~60s TTL.
- Browser: KPI cards, period strip, cash-flow area chart, payment-mode donut all
  rendered with the correct figures.

## Deferred
- Cache invalidation wired to domain events (currently 60s TTL only).
- Seat-utilization heatmap, ARPU / retention / peak-hours insights, CSV/PDF
  export of the dashboard, top-plans-by-revenue.
- Charts move to true CQRS read models in service-analytics if a tenant's data
  volume makes on-read aggregation slow.
