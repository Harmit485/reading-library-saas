# M0 — Foundation (event-driven, multi-service)

**Status: backend + frontend complete and runtime-verified** (browser-driven end
to end). Remaining M0 items (Testcontainers integration test, per-service
Dockerfiles) are listed at the end.

## What was built

The full spine of the platform across the 3-service + gateway topology
(see [ARCHITECTURE.md](../ARCHITECTURE.md)):

- **platform-core** — `TenantContext` (ThreadLocal), `TenantResolutionFilter`
  (header → subdomain → JWT-claim), `TenantAwareDocument` + single global
  `TenantAwareMongoRepositoryImpl` that scopes tenant docs and leaves global
  docs (Tenant/User) alone. JWT security (`JwtService`, `JwtAuthenticationFilter`,
  stateless `SecurityConfig`, BCrypt-12). Config-driven field framework
  (`FieldConfiguration`, `FieldConfigDefaults`, `FieldConfigValidator`,
  `GET /api/config/fields/{entity}`). Idempotency ledger for consumers.
- **events-contract** — `EventEnvelope`, `DomainEvent`, `DomainEventPublisher`
  port, `Topics`, `MemberRegistered`.
- **service-core** — super-admin bootstrap, tenant provisioning (+ seeds field
  configs), auth/login, member registration, and the Kafka `DomainEventPublisher`
  implementation (keyed by tenantId, explicit topics).
- **service-notifications** — idempotent Kafka consumer, channel abstraction
  (console impl), retry + dead-letter error handler.
- **service-analytics** — CQRS read model (`MemberCount`) maintained by an
  idempotent consumer via atomic `$inc`; dashboard read endpoint.
- **gateway** — Spring Cloud Gateway routing + edge JWT check.
- **frontend** (Vite + React + TS, TanStack Query, Zustand, react-hook-form +
  Zod, Tailwind) — login, super-admin tenant creation, the **dynamic
  field-config renderer** (forms built from `GET /api/config/fields/{entity}`,
  no hardcoded fields), and an analytics dashboard. Talks to the gateway via a
  Vite dev proxy (no CORS in dev).

## Demo (all verified at runtime on 2026-07-05)

Prereq: JDK 21, `docker compose up -d`, then run each service with
`./gradlew :service-*:bootRun`.

| Step | Call | Result |
|------|------|--------|
| Super-admin seeded on boot | — | `admin@libraryapp.com` created |
| Super-admin login | `POST /api/auth/login` | access + refresh JWT |
| Create tenant + owner | `POST /api/admin/tenants` (SUPER_ADMIN) | tenant `gyaan-library`, owner user, field configs seeded |
| Owner login | `POST /api/auth/login` | JWT with `tenant_id`, `ROLE_OWNER` |
| Field config | `GET /api/config/fields/student` | 19 seeded fields |
| Register member (valid) | `POST /api/members` | `201`, `MEM-00001`, event published |
| Register member (invalid) | `POST /api/members` | `422` with per-field errors (required + mobile regex) |
| Event → notifications | (Kafka) | welcome message logged |
| Event → analytics | `GET /api/analytics/members/count` | count increments per registration (CQRS) |
| Tenant isolation | analytics as super-admin (no tenant) | `400 No tenant bound` — no data leak |
| Through gateway | `:8080` routes + edge auth | no-token → `401`; with-token → routed `200` |

## Notes / deliberate deferrals

- **Mongock** deps were removed from the services for now; indexes come from
  `auto-index-creation`. Mongock execution is wired in the integration-test step
  where it can run against Testcontainers Mongo. (Dependency stays in the catalog.)
- **`-parameters`** compiler flag is enabled for all modules (needed for
  `@PathVariable` binding in shared-library controllers like the config endpoint).
- Membership-id generation is a placeholder (count-based); the gap-free per-tenant
  series is M2.

## Frontend demo (browser-verified 2026-07-05)

`docker compose up -d`, backend services via `bootRun`, then `cd frontend &&
pnpm install && pnpm dev` (proxies `/api` → gateway). Verified in-browser:
owner login → dashboard reads "Total members" from the analytics CQRS read model
→ dynamic 19-field registration form → submit creates `MEM-00004` → dashboard
refresh shows the count increment (event flowed core → Kafka → analytics).

## Remaining for M0
1. Testcontainers integration test for the member-registration → event → consumer flow.
2. Per-service Dockerfiles + a full `docker compose up` app demo.
