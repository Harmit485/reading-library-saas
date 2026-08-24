# Security

> Controls implemented across M0 (auth, tenant isolation) and M9 (rate limiting,
> audit log, observability). Items still open are called out inline and in the
> DPDP checklist below.

## Secrets management

- No secrets in the repo. `.env.example` holds placeholders; real values live in
  the team password manager.
- Generate strong secrets: `openssl rand -base64 32` for `JWT_SECRET` and
  `AADHAAR_ENC_KEY`.
- Production secrets are injected as environment variables on the VM, never
  baked into images.

## Authentication & authorization

- JWT access tokens (short TTL) + refresh tokens stored in Redis for revocation.
- Passwords hashed with BCrypt (cost 12).
- Fine-grained permissions (`PAYMENT_RECORD`, `EXPENSE_APPROVE`, `MEMBER_DELETE`,
  `REFUND_ISSUE`, `PLAN_EDIT`, …) with per-user overrides.
- Mobile OTP login via a pluggable provider (console-log in local dev).

## Tenant isolation

- `tenantId` on every document; `TenantAwareRepository` appends it to every
  query. ArchUnit fails the build if a repository bypasses it.
- Tenant resolved per request (header → subdomain → JWT claim) and stashed in a
  ThreadLocal, propagated to async/scheduled/event paths.

## Aadhaar & DPDP handling

- Default: store Aadhaar **masked** (`XXXX XXXX 1234`). No full number at rest.
- Full-number storage is an explicit per-tenant opt-in and is **encrypted at
  rest** with a KMS/Vault-managed field-level key; always masked in API
  responses.
- Collect only what's needed; ID proof upload can be deferred (paper-first
  reality) with an audited follow-up task.

### DPDP compliance checklist (to verify before go-live)

- [x] Consent captured and timestamped for marketing and photo publication
      (`consentAt`); enforced at publish time (M7).
- [x] Success-gallery entries unpublishable without an explicit consent record
      (publish returns 400 without a timestamped consent — M7).
- [x] Data subject can request export/erasure of their personal data
      (`GET /api/members/{id}/export`, `POST /api/members/{id}/erase` — M10).
      Erasure anonymizes PII and deletes stored media; financial records survive
      de-identified; the audit record itself carries no PII.
- [x] Aadhaar full number encrypted (AES-256-GCM, `AADHAAR_ENC_KEY`),
      access-logged (every reveal is an `ID_PROOF_REVEALED` audit event), and
      masked in all responses. Without a configured key only the mask is stored.
- [x] Audit log is append-only at the application layer (insert-only via
      `AuditService`, no update/delete path). **Before go-live**, also grant the
      app's Mongo user `find`+`insert` but not `update`/`remove` on
      `audit_events` so immutability is enforced by the database, not just code.

## Audit log

- Sensitive actions (payments, refunds, subscription cancellations, tenant/owner
  creation) write an immutable `audit_events` record: actor + roles, tenant,
  action, target, before/after snapshot, client IP, and timestamp.
- Insert-only via `AuditService` (MongoTemplate `insert`); there is no update or
  delete path in the codebase, and the `AuditController` is read-only and
  owner-scoped. Failures to audit are logged but never roll back the business
  action.
- Enforce immutability at the DB layer before go-live (see DPDP checklist).

## Observability

- Micrometer → Prometheus metrics on `/actuator/prometheus` for every service.
- ECS-structured JSON logs in prod, with `requestId` / `tenantId` / `userId` in
  the MDC so a request is traceable across the gateway and services. The gateway
  mints an `X-Request-Id` at the edge and propagates it downstream.
- Opt-in Prometheus + Loki + Grafana stack (`docker-compose.observability.yml`).

## OWASP hygiene

- Parameterized Mongo queries only (no string-built filters).
- Input validation server-side (config-driven + bean validation); output
  encoding on the frontend.
- Strict CORS; CSRF protection where cookies are used.
- Per-tenant AND per-IP token-bucket rate limiting in Redis; stricter limits on
  auth endpoints.
- HTTPS enforced by Caddy in production.
- Actuator endpoints locked down to admin.
