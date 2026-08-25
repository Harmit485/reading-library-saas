# Reading Library SaaS

Multi-tenant SaaS for self-study / reading libraries in India. Records the way
real libraries actually operate — cash at reception, walk-in registration,
backdated entries, paper IDs — rather than forcing a digital-first workflow.
Every tenant-variable rule is configurable, not hardcoded.

> **Status: M0 in progress.** The multi-service scaffold builds and boots (4
> Spring Boot services, `./gradlew build` green). Business logic (auth, field
> config, event flows) is being layered in now. See [DECISIONS.md](DECISIONS.md).

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/login.png" alt="Sign-in page"></td>
<td width="50%"><img src="docs/screenshots/dashboard.png" alt="Owner dashboard"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/members.png" alt="Members list"></td>
<td width="50%"><img src="docs/screenshots/rooms.png" alt="Room seat map"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/dues.png" alt="Outstanding dues"></td>
<td width="50%"><img src="docs/screenshots/plans.png" alt="Membership plans"></td>
</tr>
</table>

## Architecture in one line

Event-driven, right-sized split: a transactional **core** service + decoupled
**notification** and **analytics** (CQRS read side) services over **Kafka**,
behind an **API gateway** — one monorepo, fits one cheap VM. Full picture:
[ARCHITECTURE.md](ARCHITECTURE.md).

## Stack

- **Backend:** Spring Boot 3.x, Java 21, Spring Data MongoDB, Spring Security,
  Spring Kafka, Spring Cloud Gateway. Gradle (Groovy DSL) monorepo. Mongock for
  migrations. Build/run requires **JDK 21**.
- **Frontend:** React 18 + Vite + TypeScript, TanStack Query, Zustand, Tailwind
  + shadcn/ui, react-hook-form + Zod. pnpm, Node 20 LTS.
- **Data / infra:** MongoDB 7 (database-per-service), Redis 7, Kafka via
  **Redpanda**, S3-compatible storage (MinIO local / Cloudflare R2 prod), Caddy
  for TLS in front of the gateway.

## Layout

```
backend/            Gradle monorepo (JDK 21)
  settings.gradle            module list (source of truth)
  gradle/libs.versions.toml  version catalog
  gradlew                    wrapper (Gradle 8.12)
  # --- shared libraries ---
  platform-core/             tenancy, security, config framework, audit (MVC)
  events-contract/           Kafka event records, topics, publisher port
  module-identity/           tenants, users, roles, auth
  module-library/            rooms, seats, shifts, plans
  module-membership/         students, KYC, subscriptions, allocations
  module-operations/         check-in/out, attendance
  module-billing/            payments, receipts, dues, refunds
  module-expenses/           expenses, vendors, recurring
  module-marketing/          success gallery, public page, leads
  # --- deployable services ---
  service-core/              :8081  wires domain modules; publishes events
  service-notifications/     :8082  Kafka consumer; channels, retry, DLQ
  service-analytics/         :8083  Kafka consumer; CQRS read models
  gateway/                   :8080  Spring Cloud Gateway (routing/auth/rate-limit)
frontend/           React + Vite app (added in M0)
deploy/caddy/       TLS reverse proxy (prod)
docs/               ARCHITECTURE / CONFIG / SECURITY / DEPLOYMENT
docker-compose.yml  local dev: Mongo, Redis, Redpanda, MinIO
```

Domain modules split into a public `~api` and a private `~internal` package;
cross-module coupling is enforced by ArchUnit (`ModuleBoundaryTest` in
service-core). Services never call each other directly — only via Kafka events.
See [ARCHITECTURE.md](ARCHITECTURE.md).

## Quickstart

One script runs the whole stack — datastores, all four services (under JDK 21,
with `.env` secrets exported), and the frontend:

```bash
cp .env.example .env          # fill in secrets (see docs/SECURITY.md)
./run.sh up                   # infra + services + frontend, then open :5173
```

Other subcommands: `./run.sh status`, `logs <name>`, `down` (add `--infra` to
stop the datastores too), `restart`, `smoke` (Playwright e2e), `obs up`
(Prometheus/Grafana/Loki), `build`. It auto-detects JDK 21 (`brew install
openjdk@21` if missing) and runs on macOS's stock bash.

<details><summary>Manual steps (what <code>run.sh</code> automates)</summary>

**Prerequisite:** JDK 21 must be the JVM that runs Gradle. If your default
`java` is newer, set `JAVA_HOME` to a JDK 21.

```bash
docker compose up -d          # MongoDB, Redis, Redpanda, MinIO
cd backend && ./gradlew build # compiles all services, runs ArchUnit checks
```
</details>

Backing services (default local ports — see `docker-compose.yml` if you've
remapped any to avoid collisions with other services on your machine):
- MongoDB → `localhost:27017` (databases: `libraryapp_core`, `_notifications`, `_analytics`)
- Redis → `localhost:6379`
- Redpanda (Kafka API) → `localhost:9092`; console UI → `localhost:8090`
- MinIO → API `localhost:9000`, console `localhost:9001`

Run an individual service from Gradle against those (or just use `./run.sh`):

```bash
cd backend && ./gradlew :service-core:bootRun          # :8081
# also: :service-notifications:bootRun (:8082), :service-analytics:bootRun (:8083),
#       :gateway:bootRun (:8080)
```

For containerised / production runs (per-service Dockerfiles + Caddy), see
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Docs

| Doc | Purpose |
|-----|---------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Module graph, tenant resolution, data flows |
| [DECISIONS.md](DECISIONS.md) | Decision log (ADRs) |
| [docs/CONFIG.md](docs/CONFIG.md) | Every tenant-configurable knob and its default |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model, secrets, Aadhaar/DPDP handling |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Single-VM deploy + backup runbook |
| [FUTURE.md](Milestones/FUTURE.md) | Deferred choices and their trigger conditions |

## Milestones

M0 Foundation → M1 Library setup → M2 Registration/KYC → M3 Subscriptions &
allocation → M4 Operations → M5 Payments & expenses → M6 Dashboard → M7
Marketing/public page → M8 Notifications → M9 Hardening. Each is independently
runnable via `docker compose up` and ships a `MILESTONE.md`.
