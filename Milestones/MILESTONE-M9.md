# M9 — Hardening

**Status: complete and runtime-verified** (API + browser + container). Builds on
M0–M8. Nothing committed (per project convention).

## What was built

### 1. Rate limiting (gateway)
- Redis token-bucket limiter run at the edge as a `GlobalFilter` (order −110,
  ahead of the JWT edge filter) so even unauthenticated floods are capped. An
  atomic Lua script (`scripts/token-bucket.lua`) does refill-then-consume in one
  round-trip, race-free across gateway instances. **Fails open** if Redis is down.
- Two dimensions: **per-IP** (always) and **per-tenant** (best-effort tenant from
  the JWT) so one noisy tenant can't starve others and one IP can't starve a
  tenant. Auth routes (`/api/auth/**`) get a much stricter per-IP budget.
- Configurable buckets in `application.yml`; returns `429` + `Retry-After`, and
  `X-RateLimit-Remaining` on allowed requests.

### 2. Audit log (immutable, append-only)
- `platform-core/audit`: `AuditEvent` (getters only, no setter), written
  insert-only via `AuditService` (MongoTemplate `insert`) — no update/delete path
  anywhere. Captures actor + roles (SecurityContext), tenant, action, target,
  before/after snapshot, client IP, timestamp. Auditing failure is logged, never
  rolls back the business action.
- Wired into the sensitive actions: **payment recorded**, **refund issued**,
  **subscription cancelled** (before/after status + refund), **tenant + owner
  created** (recorded against the new tenant via `recordForTenant`).
- Owner-only read API `GET /api/audit` (paged, action filter). Frontend **Audit**
  page (glass): action filter, expandable rows showing actor/IP and a
  colour-coded before/after diff.
- DB-level immutability (Mongo user without update/remove on `audit_events`) is
  documented as the go-live step in SECURITY.md.

### 3. Observability
- `micrometer-registry-prometheus` on all four services → `/actuator/prometheus`.
- **Structured logs**: ECS JSON in prod (`LOG_FORMAT=ecs`) with an
  `MdcContextFilter` (platform-core) putting `requestId` / `tenantId` / `userId`
  in the MDC. The gateway mints/propagates `X-Request-Id` (`RequestIdFilter`,
  deduped via `beforeCommit` `putIfAbsent`) so a request is traceable edge→service.
- `docker-compose.observability.yml`: Prometheus + Loki + Promtail + Grafana with
  auto-provisioned datasources; Prometheus scrapes the host services.

### 4. Dockerfiles + prod compose + Mongock
- Multi-stage per-service Dockerfiles (JDK build → JRE runtime, non-root, jar
  glob) + `backend/.dockerignore`.
- `docker-compose.prod.yml` overlay: the four JVM services (built from the
  Dockerfiles) + Caddy (`Caddyfile.prod` → `gateway:8080`), config from `.env`.
- **Mongock** wired into service-core (`@EnableMongock`, scan package); first real
  change unit `001-baseline-audit-index` creates the `(tenantId, action, at)`
  index that backs the filtered audit query. Recorded in `mongockChangeLog`.

### 5. Playwright smoke test
- `frontend/e2e/smoke.spec.ts`: login (UI) → register member → allocate seat →
  record payment → assert the payment on the member profile **and** in the audit
  log (UI). Write steps use the token the login UI obtained, so the whole
  gateway→services→datastore chain is exercised without fighting the 19-field
  dynamic form. `pnpm e2e`.

### 6. Backup + docs
- `deploy/backup/mongo-backup.sh` (nightly `mongodump --archive --gzip` → R2,
  local prune) and `mongo-restore.sh` (with a monthly restore-drill flow).
- Finalized `docs/DEPLOYMENT.md` (single-VM runbook, all compose files, TLS,
  observability, backups, CI/rollback) and `docs/SECURITY.md` (audit +
  observability sections, DPDP checklist updated to reality).

## Verified (2026-07-05, tenant `book-nook`)
- **Rate limit**: 20× `/api/auth/login` → first ~9 `401`, then `429` with
  `Retry-After: 4`; authed API stays `200` with `X-RateLimit-Remaining`.
- **Audit**: recorded a payment → `GET /api/audit` returned the `PAYMENT_RECORDED`
  event (actor `ROLE_OWNER`, after-snapshot, IP, ts); Audit page rendered it with
  the expandable diff.
- **Observability**: `/actuator/prometheus` `200` on gateway + core; Prometheus
  targets `up`; ECS JSON log line carried `requestId`/`tenantId`/`userId`;
  Grafana + Prometheus healthy.
- **Mongock**: change unit `EXECUTED` in `mongockChangeLog`; `tenant_action_at_idx`
  present on `audit_events`.
- **Docker**: multi-stage gateway image built (481 MB) and booted as a container
  (`Started GatewayApplication`, `/actuator/health` `200`). *Committed Dockerfiles
  are CA-free; local builds behind the corporate Netskope MITM need the root CA
  injected — documented in DEPLOYMENT.md.*
- **Playwright**: `1 passed` — the full login→register→allocate→pay flow.

## Deferred
- DB-user enforcement of audit immutability (documented go-live step).
- Grafana dashboards as code (datasources are provisioned; dashboards are not).
- Loki log shipping only captures containerised services (Promtail reads the
  Docker socket); host/Gradle-run services aren't shipped in dev.
- Still open from earlier milestones: Aadhaar full-number encryption-at-rest,
  data-subject export/erasure, CQRS-ify heavy dashboards, GST report,
  wildcard-subdomain tenant routing.
