# M3 — Subscriptions & Seat Allocation

**Status: complete and runtime-verified** (API + browser). The concurrency-critical
milestone. Builds on M0–M2.

## What was built

### Cross-module seam
- `module-library` now exposes a public `LibraryQuery` API (+ `SeatView`,
  `ShiftView`, `RoomView`, `PlanView`) so membership can read rooms/seats/shifts/
  plans without touching library internals (ArchUnit-enforced).

### Allocation safety (layered)
- **Redis distributed lock** (`DistributedLock`, platform-core) — SET NX PX with
  compare-and-delete unlock; serialises the check-then-write per seat.
- **Gender enforcement** and **shift-overlap** checks in the service layer
  (allocating an overlapping shift on a seat is rejected).
- **Mongo partial unique index** on `(tenantId, seatId, shiftId)` filtered to
  `status = ACTIVE` (built programmatically in `AllocationIndexes`) — the durable
  backstop: a race that slips past the checks fails the second `save` → 409.
- Optimistic locking via inherited `@Version`.

### Subscription lifecycle
- `allocate` (creates allocation + subscription snapshotting the plan),
  `cancel` (pro-rated refund + security deposit, releases the seat, promotes the
  waitlist), `pause`/`resume` (pause extends the term, capped at
  `max-pause-days`), `transfer` (move to another seat in the same room, re-checked
  under lock).
- **Waitlist** per (room, shift): `enqueue`, and `promoteNext` on release —
  head of queue → NOTIFIED with a claim deadline + a `seat.waitlist.available`
  event.
- Publishes `seat.allocated` to Kafka.

Endpoints: `GET /api/allocations/availability?roomId=&shiftId=`,
`POST /api/allocations`, `GET /api/subscriptions?memberId=`,
`POST /api/subscriptions/{id}/cancel|pause|resume|transfer`,
`POST /api/waitlist`, `GET /api/waitlist?roomId=&shiftId=`.

### Frontend (glass)
- **Allocate** page: room + shift picker → colour-coded seat map (available /
  occupied / maintenance) → click available seat → allocation modal (member +
  plan) → allocate; the map refreshes live.
- **Member profile** now lists subscriptions with status badges and
  pause/resume/cancel actions.

## Verified (2026-07-05)
- API (tenant `study-point`): availability 12/12 → allocate → seat OCCUPIED;
  double-book with an overlapping shift → `409 "overlapping shift (Full Day)"`;
  LADIES room + MALE member → `400 "reserved for ladies"`; cancel → refund
  `₹1700` (pro-rata + deposit), seat freed, waitlisted member promoted
  WAITING→NOTIFIED. ArchUnit boundary test green.
- Browser: seat map → clicked A1 → modal → allocated Asha Rao → A1 turned red;
  profile shows the ACTIVE subscription (+ the earlier CANCELLED one with refund).

## Deferred
- Upgrade/downgrade and renew actions; waitlist claim-expiry sweep (a scheduled
  job — M4/M9); real-time seat-map push via Redis pub/sub (currently refetch).
- Per-tenant config for max-pause-days / claim-window (currently app defaults).
