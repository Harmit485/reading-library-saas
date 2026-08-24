# M1 — Library Setup

**Status: complete and runtime-verified** (API + browser). Builds on M0.

## What was built

### Backend (`module-library`, wired into `service-core`)
- **Rooms** — gender policy (LADIES/GENTS/ANY), AC flag, allocation mode
  (DEDICATED/FLOATING/SHIFT_BASED_DEDICATED), a layout grid of SEAT/AISLE/BLOCKED
  cells, amenities. Creating a room **generates `Seat` documents** from the SEAT
  cells, numbered by grid position (A1, B3, …).
- **Seats** — row/col/number, attributes (near-window, plug-point, locker),
  status (ACTIVE/MAINTENANCE/INACTIVE). Compound unique index on
  (tenantId, roomId, row, col).
- **Shifts** — minutes-from-midnight time bands with **overlap detection**
  (non-blocking: a full-day shift is expected to overlap sub-shifts, but the API
  reports which shifts it overlaps).
- **Plans** — (room + shift + allocation mode + duration) → price, plus joining
  fee, security deposit (+ refundable flag), late fee, discount.
- **Seeding on tenant creation** — via an **in-process Spring `ApplicationEvent`**
  (`TenantProvisionedEvent` published by identity, consumed by a library seeder),
  so `module-identity` does not depend on `module-library`. Seeds 3 shifts
  (Morning/Evening/Full Day), Hall A (3×4, 12 seats), and 2 plans.

Endpoints: `POST/GET /api/rooms`, `GET /api/rooms/{id}`, `GET /api/rooms/{id}/seats`,
`POST/GET /api/shifts`, `POST/GET /api/plans`.

### Frontend
- **Liquid-glass redesign** — frosted translucent panels (`backdrop-blur` +
  subtle borders/shadows) over a soft, multi-colour gradient background; muted
  indigo accent. Applied across all pages via a small design-system layer in
  `index.css` (`glass-panel`, `glass-input`, `btn-primary`, …).
- **New M1 pages** (owner): **Rooms** (list + create + colour-coded **seat-map**
  visualization from the layout grid), **Shifts** (list + create with overlap
  warning), **Plans** (cards + create). Nav extended with a Setup group.

## Verified (2026-07-05)
- API: fresh tenant `focus-hub` auto-seeded 3 shifts, 2 plans, Hall A with 12
  seats (A1–C4); creating "Late Morning" 09:00–13:00 returned
  `overlapsWith: [Morning, Full Day]`.
- Browser: owner login → glass Rooms page → clicked Hall A → 3×4 seat map (12
  green Active tiles + legend); Plans cards resolve room/shift names; Shifts list
  sorted by start time.

## Deferred
- Interactive drag-to-place **layout builder** (M1 uses rows×cols → auto all-SEAT
  grid; SEAT/AISLE/BLOCKED is modelled and rendered, just not yet editable in UI).
- Seat attribute editing + status changes from the UI.
- Plan edit/deactivate UI.
