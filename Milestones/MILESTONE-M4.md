# M4 — Operations: Check-in / Attendance

**Status: complete and runtime-verified** (API + browser). Builds on M0–M3.

## What was built

### Cross-module seam
- `module-membership` now exposes a public `MembershipQuery` API (`MemberView`,
  `ActiveSubscriptionView`) so operations can resolve members (by id / mobile /
  membership id / name) and their active subscriptions without touching
  membership internals (ArchUnit-enforced).

### Backend (`module-operations`)
- **Check-in / check-out** — a member checks in against their active
  subscription; blocked if they have none or are already checked in.
- **Floating-room capacity** — for FLOATING allocation, check-in is blocked when
  the room's checked-in count reaches its active-seat count.
- **Reception search** — by name / mobile / membership id, with a "checked in"
  flag (QR scan lands in the same search box).
- **Live occupancy**, **per-member attendance calendar**, and **owner daily
  reports** (grouped counts).
- **Auto-checkout job** — `@Scheduled` cross-tenant sweep (a single
  `MongoTemplate` bulk update, no per-tenant iteration) closes sessions left open
  past the operating window; plus an owner "close open" (end-of-day) endpoint.

Endpoints: `POST /api/attendance/checkin|checkout|close-open`,
`GET /api/attendance/search?q=`, `GET /api/attendance/live`,
`GET /api/attendance?memberId=&from=&to=`, `GET /api/attendance/report?from=&to=`.

### Frontend (glass)
- **Reception check-in** page: search box → results with per-member check-in/out,
  and a live "Currently in" panel (auto-refreshing) with check-out.

## Verified (2026-07-05)
- API: check-in (QR) → CHECKED_IN; double check-in → `409`; member with no active
  subscription → `400`; live shows the member; check-out → CHECKED_OUT; daily
  report and per-member calendar return the day's sessions; close-open clears
  live.
- Browser: searched "Asha" → Check in → moved to "Currently in: 1 (since 13:29 ·
  MANUAL)". ArchUnit boundary test green.

## Notes / deferred
- **Date-only bug found & fixed by running it:** `date` is stored as an ISO
  string (a `LocalDate` was persisted as IST-midnight but queried as UTC-midnight,
  so exact-day ranges missed). Also, Spring Data Mongo `Between` is *exclusive*
  and can't put two bounds on one field via a derived query — switched to an
  explicit `@Query` with `$gte`/`$lte`.
- Floating allocation model (multiple members sharing a floating room) is a M3
  simplification; the capacity check is in place for when it lands.
- Attendance heatmap / weekly-monthly report widgets are M6 dashboard work.
