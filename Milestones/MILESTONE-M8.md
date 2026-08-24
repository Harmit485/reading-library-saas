# M8 — Notifications

**Status: complete and runtime-verified** (API + browser). Builds on M0–M7 and
extends the `notification-service` foundation from M0.

## What was built

### Event backbone extensions
- New payloads carrying recipient info: `PaymentRecorded` (billing publishes it
  on `record`) and `SubscriptionExpiring`.
- **Expiry reminders**: `ExpiryReminderService` in service-core scans active
  subscriptions due within 7 days and publishes `subscription.expiring` — daily
  on a schedule, plus a manual `POST /api/reminders/run`.

### notification-service
- **Channels** — a pluggable `NotificationChannel` interface with **in-app
  inbox** and **console** (real), and **email / WhatsApp / SMS** adapters that
  are disabled-until-configured stubs (interface-first). A dispatcher fans each
  notification out to every enabled channel.
- **Templates** — built-in defaults per event type + tenant overrides, resolved
  by `TemplateService`; a `{{placeholder}}` engine renders `{{name}}`,
  `{{amount}}`, `{{plan}}`, etc. Editable via admin API.
- **Consumers** — Kafka listeners for `member.registered` (welcome),
  `payment.recorded` (receipt), `subscription.expiring` (reminder). Each dedupes
  on `eventId` (idempotency), restores the tenant, renders the template, and
  dispatches. Retry + DLT already wired (M0).
- **Dead-letter visibility** — a `*.DLT` topic-pattern consumer persists failed
  events (with the exception) to a collection an owner can view.
- Admin API under `/api/notifications/**` (inbox, templates, dead-letters);
  the gateway routes it to the notification service.

### Frontend (glass)
- **Notifications** page: the in-app inbox (auto-refreshing), an editable
  template panel per event type (with a "custom" badge), and a delivery-failures
  panel.

## Verified (2026-07-05, tenant `book-nook`)
- Templates: 3 built-in defaults listed; overriding `payment.recorded` →
  `customised: true`.
- Register member → welcome inbox ("…welcome…! Your membership ID is
  BKN-2026-00002"); record payment → receipt inbox ("…received INR 1200 via UPI.
  Receipt #000003…"); set a sub to expire in 3 days + `reminders/run` →
  reminder inbox ("…expires on 2026-07-08 (3 days left)…"). All rendered from
  templates; console channel logged in parallel; dead-letters endpoint `[]`.
- Browser: the Notifications page showed the 4 inbox messages and the template
  editor (incl. the custom payment template).

## Deferred
- Seat-allocation and waitlist notifications (events lack recipient contact —
  enrich the payloads); birthday + broadcast triggers; a real SMTP / Meta Cloud
  API implementation behind the existing adapters; per-subscription "last
  reminded" tracking to avoid daily repeats; unread/read counts in the inbox UI.
