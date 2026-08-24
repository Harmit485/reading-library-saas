# Architecture

A **right-sized, event-driven system**: a transactional core service plus two
genuinely-decoupled services (notifications, analytics) communicating over Kafka,
behind an API gateway. Not a microservice mesh — we split only what benefits from
decoupling and deliberately keep the transactional domain together (splitting it
would force distributed transactions/sagas for no real gain). All services build
from one Gradle monorepo with shared contract libraries, and all of it still fits
a single cheap VM.

> This overrides the original brief's "no microservices in MVP" rule — a
> deliberate decision (resume value + a genuinely event-driven design). See
> [DECISIONS.md](DECISIONS.md).

## One-page overview

Runtime topology, `service-core`'s internal modules, the event-driven link to
notifications/analytics, and the data/multi-tenancy layer, in one diagram.

```mermaid
flowchart TB
    client(["Client<br/>(React + Vite Web App)"])

    subgraph edge["Edge"]
        gw["API Gateway :8080<br/>Spring Cloud Gateway (reactive)<br/>• routing (/api/v1/** and /api/**)<br/>• JWT signature check<br/>• per-tenant + per-IP rate limit<br/>• circuit breaker + timeout per route<br/>• /actuator/health/{liveness,readiness}"]
    end

    subgraph coreBox["service-core :8081  (transactional domain — one DB, no internal sagas needed)"]
        direction TB
        identity["identity<br/>tenants, users, roles, auth"]
        library["library<br/>rooms, seats, shifts, plans"]
        membership["membership<br/>students, KYC, subscriptions"]
        operations["operations<br/>attendance"]
        billing["billing<br/>payments, receipts, dues, refunds"]
        expenses["expenses<br/>vendors, recurring costs"]
        marketing["marketing<br/>public page, leads"]
        tenantFilter["TenantResolutionFilter<br/>header → subdomain → JWT claim<br/>⇒ TenantContext (ThreadLocal)"]
    end

    outbox[("Mongo: outbox_events (same DB as core)<br/>PENDING → OutboxRelay polls → PUBLISHED<br/>retries on failure, FAILED after max-attempts")]

    kafka[("Kafka (Redpanda)<br/>EventEnvelope{eventId, tenantId, type, payload}<br/>tenantId = partition key (ordering)")]

    subgraph notifBox["service-notifications :8082"]
        notif["channel senders + retry/backoff<br/>dedupe by eventId (idempotency)<br/>exhausted → topic.DLT"]
    end

    subgraph analyticsBox["service-analytics :8083"]
        an["CQRS read models<br/>dashboards (pre-aggregated)"]
    end

    redis[("Redis<br/>• seat-allocation locks  • rate-limit buckets<br/>• tenant config cache  • refresh-token store<br/>• seat-map pub/sub  • dashboard cache")]

    mongoCore[("MongoDB<br/>core DB<br/>(tenantId on every doc)")]
    mongoNotif[("MongoDB<br/>notif log + DLQ")]
    mongoAn[("MongoDB<br/>analytics read-model")]

    thirdparty["WhatsApp / SMS / Email providers"]
    storage[("Object storage<br/>MinIO (dev) / R2 (prod)")]

    client -->|"HTTPS /api/**, JWT bearer"| gw
    gw --> coreBox
    gw --> notifBox
    gw --> analyticsBox

    tenantFilter -.scopes.-> identity & library & membership & operations & billing & expenses & marketing

    coreBox -->|"write outbox event<br/>(fast, reliable local Mongo insert)"| outbox
    outbox -->|"deliver<br/>(member.registered.v1, payment.recorded.v1,<br/>seat.allocated.v1, subscription.expiring.v1...)"| kafka
    kafka -->|consume, async & non-blocking| notifBox
    kafka -->|consume, async & non-blocking| analyticsBox

    notif --> thirdparty
    coreBox -->|"member photos, KYC docs"| storage

    coreBox --- redis
    gw --- redis
    an -.->|dashboard cache read/write| redis

    coreBox --- mongoCore
    notifBox --- mongoNotif
    analyticsBox --- mongoAn
```

Key ideas baked into the shape of this diagram:
- **No service calls another service** — Kafka is the only cross-service edge; gateway→service is plain HTTP routing.
- **`service-core` stays a monolith on purpose** — seat allocation spans membership+library+billing in one transaction; splitting it would force sagas/2PC for no benefit.
- **notifications & analytics are split** because they're async/slow (third-party rate limits) and read-heavy (CQRS), respectively — neither should contend with the transactional write path.
- **Multi-tenancy** is enforced once, at the edge of `service-core`, via `TenantResolutionFilter` → `TenantContext`, then threaded through every repository call, `@Async` task, `@Scheduled` job, and Kafka consumer.
- **Reliability primitives** on the event path: transactional-outbox staging before Kafka (a broker outage never silently drops an event), `eventId` dedup (idempotency), tenantId as partition key (per-tenant ordering), retry-with-backoff → DLQ.
- **Reliability primitives** at the edge: circuit breaker + timeout per gateway route, `Idempotency-Key` on payment writes, health/readiness probes gating container startup order. See [Reliability & Observability](#reliability--observability) below.

## Runtime topology

```
                    ┌─────────────┐
   client ────────► │ API Gateway │   Spring Cloud Gateway (reactive)
                    │  :8080      │   routing · JWT signature check ·
                    └──────┬──────┘   per-tenant + per-IP rate limit (Redis)
          ┌────────────────┼───────────────────────┐
          ▼                                         ▼
   ┌───────────────┐                        ┌──────────────────┐
   │ service-core  │                        │ service-analytics│
   │  :8081        │                        │  :8083           │
   │ identity,     │                        │ CQRS read models,│
   │ library,      │                        │ dashboards       │
   │ membership,   │                        └────────▲─────────┘
   │ operations,   │                                 │ consumes
   │ billing,      │   publishes domain events       │
   │ expenses,     │────────────┐          ┌─────────┴─────────┐
   │ marketing     │            ▼          │  service-          │
   └──────┬────────┘   ┌─────────────────┐ │  notifications     │
          │            │ Kafka (Redpanda)│─►  :8082             │
          │            └─────────────────┘ │ channels, retry,   │
          │                                │ DLQ, idempotency   │
          │                                └────────────────────┘
   Redis: seat-allocation locks · token-bucket rate limit ·
          tenant config cache · refresh-token store · seat-map pub/sub
   Mongo: database-per-service (core / analytics read-model / notif log+DLQ)
```

Ports: gateway `8080`, core `8081`, notifications `8082`, analytics `8083`.

### Why these boundaries (the defensible part)

- **service-core stays whole.** Seat allocation touches membership + library +
  billing in one transaction; splitting them would need sagas/2PC. Keeping them
  in one service with one database is the correct, cheaper call.
- **notifications is split.** Sending WhatsApp/SMS/Email is async, slow, retried,
  and rate-limited by third parties. It must not block a reception clerk saving a
  payment. Perfect fit for an event consumer.
- **analytics is split (CQRS read side).** Dashboards are read-heavy aggregations.
  A separate service consumes events and maintains pre-aggregated read models, so
  the dashboard is fast and never contends with the transactional write path.

## Monorepo module graph

One Gradle build; libraries are reused across services, services are the
deployables.

```
shared libraries (not deployable)
  platform-core      tenancy · security · config framework · audit · common (MVC)
  events-contract    event payload records · topic names · EventEnvelope · publisher port
  module-identity    ┐
  module-library     │  domain logic libraries, wired into service-core.
  module-membership  │  Each splits into a public `~api` package and a private
  module-operations  │  `~internal` package; only `~api` is importable across
  module-billing     │  modules. Enforced by ModuleBoundaryTest (ArchUnit) in
  module-expenses    │  service-core, where every module is on the classpath.
  module-marketing   ┘

deployable services (Spring Boot `bootJar`)
  service-core            depends on platform-core + events-contract + all module-*
  service-notifications   depends on platform-core + events-contract  (own DB)
  service-analytics       depends on platform-core + events-contract  (own DB + Redis)
  gateway                 standalone reactive; jjwt only (no platform-core)
```

Dependency rules (enforced at compile time by the Gradle graph, and by ArchUnit):
- `platform-core` and `events-contract` depend on no domain module and no service.
- Domain modules depend on `platform-core` + `events-contract`, and on a sibling
  module only when the domain requires it (e.g. `membership → library`), via that
  sibling's `~api` package only.
- **No service depends on another service.** They talk only through Kafka events
  defined in `events-contract`. That is the decoupling.
- `gateway` shares no code with the MVC stack (it's reactive/WebFlux).

## Event flow

Domain modules publish through the `DomainEventPublisher` port (in
`events-contract`) — they know nothing about Kafka. `service-core` provides the
Kafka implementation, wrapping each event in an `EventEnvelope`:

```
eventId · tenantId · type · occurredAt · payload
```

- **tenantId** is the Kafka partition key → a tenant's events stay ordered, and
  consumers restore it into `TenantContext` before handling.
- **eventId** → consumers dedupe on it for **idempotency** (at-least-once
  delivery means the same event can arrive twice).
- Consumers retry with backoff; on exhaustion the record goes to a
  **dead-letter topic** (`<topic>.DLT`) for owner visibility.

Example: member registration → `service-core` saves the member and publishes
`member.registered.v1` → `service-notifications` sends the welcome message,
`service-analytics` increments the new-member rollup. Neither blocks the
registration response.

## Multi-tenancy

**Strategy:** shared database *per service*, shared collections, `tenantId`
discriminator on every document.

**Tenant resolution order** (first match wins), a servlet `Filter` in
`platform-core`:

1. `X-Tenant-Id` header — API clients / internal calls.
2. Subdomain — `<tenant-slug>.libraryapp.com`.
3. JWT claim — `tenant_id`, embedded at login.

```
request → TenantResolutionFilter → TenantContext (ThreadLocal)
        → service → TenantAwareRepository → every Mongo filter gets { tenantId }
```

**Propagation off the request thread:**
- `@Async` → a `TaskDecorator` copies `TenantContext` to the worker thread.
- `@Scheduled` → jobs iterate active tenants explicitly; never assume one tenant.
- **Kafka consumers** → tenant travels in the `EventEnvelope` and is restored into
  `TenantContext` at the start of the listener (the cross-service equivalent of
  the event-listener rule).

**Indexes:** every collection has a compound index beginning with `tenantId`.

## Configurable field framework

Nothing tenant-variable is hardcoded (is Aadhaar mandatory? is a deposit taken?).
Each configurable entity has known fields + tenant-defined custom fields; per
field a tenant sets `required` / `visible` / `label` / `helpText` /
`validationPattern`, with custom fields stored in a `customFields` sub-document.
Backend validation is config-driven (`FieldConfigValidator`), never `@NotNull` on
configurable fields; the frontend renders forms from `GET /config/fields/{entity}`.
Full knob list: [docs/CONFIG.md](docs/CONFIG.md).

## Reliability & Observability

Added once the system had a real write path worth protecting (payments) and a
real failure mode worth guarding against (a downstream service, or the broker,
being unavailable). Each item is the smallest mechanism that closes a specific
gap — not a general-purpose resilience framework.

- **Structured, correlatable logging.** `MdcContextFilter` (platform-core) puts
  `requestId`/`tenantId`/`userId` into MDC on every request; the gateway's
  `RequestIdFilter` mints/forwards `X-Request-Id` so one id threads through
  gateway → service → logs. `LOG_FORMAT=ecs` switches console output to
  structured JSON (what `docker-compose.observability.yml`'s Promtail ships to
  Loki); local dev stays human-readable with the same fields folded into the
  console pattern. `GlobalExceptionHandler` logs every handled exception (`WARN`
  for 4xx, `ERROR` with stack trace for 5xx) even though the client only ever
  sees a generic message.
- **Transactional outbox** (`service-core/messaging/outbox`). Domain events used
  to go straight to `kafkaTemplate.send()` in the request path — a broker hiccup
  silently dropped the event. Now `KafkaDomainEventPublisher` writes an
  `OutboxEvent` (a fast, reliable local Mongo insert) and returns; `OutboxRelay`
  polls `PENDING` events on a schedule and delivers them to Kafka, retrying with
  backoff and only marking `FAILED` (loudly logged) after
  `app.outbox.max-attempts` is exhausted. Not full ACID — this Mongo isn't a
  replica set, so the domain write and the outbox write aren't one transaction —
  a deliberate tradeoff against running Mongo as a replica set for this scale.
- **`Idempotency-Key` on payment writes.** `POST /api/payments` is
  `@Idempotent`; a retried request with the same key header replays the
  original response from Redis instead of recording the payment twice. Opt-in
  and best-effort (no in-flight lock) — proportionate to reception-desk
  traffic, not a payment-gateway one.
- **Circuit breaker + timeout per gateway route** (Resilience4j). Each route
  trips its breaker after a configurable failure rate and fails fast to a 503
  fallback instead of every gateway worker queuing on a service that will never
  answer in time; state transitions are logged so an outage is visible
  immediately.
- **Health/readiness probes.** All four services expose
  `/actuator/health/{liveness,readiness}`; `docker-compose.prod.yml` health-checks
  against `/readiness` and gates `depends_on` on `service_healthy`, so the
  gateway and Caddy don't start serving before the services they front actually
  can.
- **API versioning at the edge.** `/api/v1/**` (gateway `RewritePath`) sits
  alongside the existing bare `/api/**`. The version boundary lives in gateway
  config, not in every controller.

## Deferred (see [FUTURE.md](Milestones/FUTURE.md))

Observability stack (Prometheus/Grafana/Loki + distributed tracing) is wired as
an opt-in compose file, not built into the baseline. Schema registry, more
service splits, Kubernetes, and a Mongo replica set (which would upgrade the
outbox above to full ACID via multi-document transactions) are documented
there with their trigger conditions.
