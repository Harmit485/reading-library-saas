# M5 — Payments & Expenses

**Status: complete and runtime-verified** (API + browser). Builds on M0–M4.

## What was built

### Payments (`module-billing`)
- **Record payment** — cash-first (mode defaults to CASH; UPI/Card/Bank carry a
  reference). `recordedFor` supports **backdating** within a tenant window
  (default 30 days; beyond → rejected), flagged `backdated`.
- **Gap-free receipt numbers** per tenant (via `SequenceGenerator`), with a
  configurable series start.
- **Receipt PDF** (PDFBox) using the tenant **billing profile** (legal name,
  GSTIN, address) — seeded from the tenant-provisioned event (name), owner-editable.
- **Partial payments** toward a subscription; **dues aging** report (0–7 / 8–30 /
  30+ day buckets with counts, amounts, and per-member lines) computed from
  active subscriptions (via `MembershipQuery.allActiveSubscriptions`) minus paid.
- Refunds supported as a `REFUND`-type payment.

### Expenses (`module-expenses`)
- **Categories** — 13 sensible defaults seeded on tenant creation (event
  listener), tenant-editable.
- **Expenses** — record with backdating, optional vendor, **bill upload** to
  object storage; **approval workflow** (staff → PENDING, owner approves →
  APPROVED; only APPROVED counts in reports).
- **Vendors** directory; **reports** by category and by month (yyyy-MM).
- **Recurring expenses** — monthly; a `@Scheduled` cross-tenant sweep (plus a
  manual run endpoint) materialises due entries as PENDING drafts for owner
  confirmation.

### Frontend (glass)
- **Expenses** page (list + status, add, approve, by-category report).
- **Dues** aging page (bucket stat cards + per-member lines linking to profiles).
- **Member profile** payment section: record payment (mode), payments list,
  receipt PDF download.

## Verified (2026-07-05, tenant `book-nook`)
- Payments: partial ₹500 + ₹400 → receipts `000001`/`000002` (gap-free); backdate
  5 days OK (`backdated: true`), 40 days → `400`; receipt PDF valid; dues =
  ₹300 outstanding in the 0–7 bucket (Vikram Sen).
- Expenses: 13 categories seeded; Rent APPROVED + Electricity PENDING → reports
  showed only Rent until approval, then both (by-month 2026-07 = ₹10200);
  recurring due-today → run created 1 PENDING draft.
- Browser: Expenses page (approve pending recurring draft) and Dues page
  (₹300 total, Vikram 0d ₹300).

## Deferred
- Installment schedules; elaborate refund approval trail; GST report; flexible
  (non-monthly) recurring schedules.
