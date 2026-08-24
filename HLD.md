# High-Level Design (Backend)

Companion to [ARCHITECTURE.md](ARCHITECTURE.md) (prose) and
[DECISIONS.md](DECISIONS.md) (why) — this doc is the diagram-first view.
Multi-tenant SaaS for reading libraries: one Gradle monorepo, 4 deployable
Spring Boot services (gateway + core + notifications + analytics), Kafka
(Redpanda) as the only inter-service link, Mongo + Redis as the data layer,
all fitting one VM.

## 0. One-page overview

Everything below in a single diagram: runtime topology, `service-core`'s
internal modules, the event-driven link to notifications/analytics, and the
data/multi-tenancy layer. Sections 1-6 break this apart one concern at a time.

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
- **Reliability primitives** at the edge: circuit breaker + timeout per gateway route (a hung/failing service fails fast instead of exhausting the connection pool), `Idempotency-Key` on payment writes (a retried POST can't double-charge), health/readiness probes gating container startup order.
- **Debuggability**: every log line carries `requestId`/`tenantId`/`userId` (MDC, structured JSON in prod); the global exception handler logs every 4xx/5xx server-side even though the client only sees a generic message.

See [§7 Reliability & Observability](#7-reliability--observability) for the full detail on each of these.

## 1. System context

Who/what talks to the backend, and the three external systems it depends on.

```mermaid
flowchart TB
    browser["Web App<br/>(React + Vite)"]
    thirdparty["WhatsApp / SMS / Email<br/>providers"]
    storage["Object storage<br/>MinIO (dev) / Cloudflare R2 (prod)"]

    subgraph backend["Reading Library SaaS — backend"]
        direction TB
        gw["API Gateway :8080"]
        core["service-core :8081"]
        notif["service-notifications :8082"]
        analytics["service-analytics :8083"]
    end

    browser -->|"HTTPS /api/**<br/>JWT bearer"| gw
    gw --> core
    gw --> notif
    gw --> analytics
    notif -->|"send message"| thirdparty
    core -->|"member photos, KYC docs"| storage
```

## 2. Runtime topology (components + datastores)

```mermaid
flowchart TB
    client(["Client"])

    subgraph edge["Edge"]
        gw["API Gateway<br/>Spring Cloud Gateway (reactive)<br/>:8080<br/>routing · JWT signature check<br/>per-tenant + per-IP rate limit"]
    end

    subgraph core_box["service-core :8081"]
        core["identity · library · membership<br/>operations · billing · expenses · marketing<br/>(one transactional domain, one DB)"]
    end

    subgraph notif_box["service-notifications :8082"]
        notif["channels · retry · DLQ · idempotency"]
    end

    subgraph analytics_box["service-analytics :8083"]
        an["CQRS read models · dashboards"]
    end

    kafka[("Kafka (Redpanda)<br/>domain event topics")]

    redis[("Redis<br/>seat-allocation locks · rate-limit buckets<br/>tenant config cache · refresh tokens<br/>seat-map pub/sub · dashboard cache")]

    mongoCore[("MongoDB<br/>core DB")]
    mongoNotif[("MongoDB<br/>notifications DB<br/>(log + DLQ)")]
    mongoAn[("MongoDB<br/>analytics read-model DB")]

    client --> gw
    gw -->|"/api/** (default)"| core
    gw -->|"/api/notifications/**"| notif
    gw -->|"/api/analytics/**"| an

    core -->|publishes domain events| kafka
    kafka -->|consumes| notif
    kafka -->|consumes| an

    core --- redis
    gw --- redis
    an -.->|dashboard cache| redis

    core --- mongoCore
    notif --- mongoNotif
    an --- mongoAn
```

**No service calls another service directly.** The only cross-service link is
Kafka; everything else (gateway → service) is client-facing HTTP routing.

## 3. Monorepo module graph

One Gradle build. Shared libraries are not deployable; only `~api` packages of
domain modules are importable across module boundaries (enforced by ArchUnit's
`ModuleBoundaryTest`).

```mermaid
flowchart TB
    platform["platform-core<br/>tenancy · security · config framework · audit"]
    events["events-contract<br/>event payloads · topic names · EventEnvelope · publisher port"]

    identity["module-identity<br/>tenants, users, roles, auth"]
    library["module-library<br/>rooms, seats, shifts, plans"]
    membership["module-membership<br/>students, KYC, subscriptions, allocations"]
    operations["module-operations<br/>check-in/out, attendance"]
    billing["module-billing<br/>payments, receipts, dues, refunds"]
    expenses["module-expenses<br/>expenses, vendors, recurring"]
    marketing["module-marketing<br/>gallery, public page, leads"]

    svcCore["service-core (bootJar) :8081"]
    svcNotif["service-notifications (bootJar) :8082"]
    svcAnalytics["service-analytics (bootJar) :8083"]
    gateway["gateway (bootJar) :8080<br/>standalone reactive, no platform-core"]

    membership -->|"~api only"| library

    identity --> platform
    library --> platform
    membership --> platform
    operations --> platform
    billing --> platform
    expenses --> platform
    marketing --> platform

    identity --> events
    library --> events
    membership --> events
    operations --> events
    billing --> events
    expenses --> events
    marketing --> events

    svcCore --> identity
    svcCore --> library
    svcCore --> membership
    svcCore --> operations
    svcCore --> billing
    svcCore --> expenses
    svcCore --> marketing
    svcCore --> platform
    svcCore --> events

    svcNotif --> platform
    svcNotif --> events

    svcAnalytics --> platform
    svcAnalytics --> events
```

## 4. Event-driven flow (example: member registration)

Domain modules never touch Kafka directly — they publish through the
`DomainEventPublisher` port; `service-core` supplies the Kafka implementation
and wraps every event in an `EventEnvelope { eventId, tenantId, type,
occurredAt, payload }`.

```mermaid
sequenceDiagram
    participant C as Client
    participant GW as Gateway
    participant Core as service-core
    participant K as Kafka (member.registered.v1)
    participant N as service-notifications
    participant A as service-analytics

    C->>GW: POST /api/members
    GW->>Core: routed request (JWT verified)
    Core->>Core: save member (Mongo, tenant-scoped)
    Core-->>C: 201 Created (response returns immediately)
    Core->>K: publish member.registered.v1 {eventId, tenantId, payload}

    par async, non-blocking
        K->>N: consume (dedupe by eventId)
        N->>N: send welcome WhatsApp/SMS/Email
        N->>N: on exhausted retries → member.registered.v1.DLT
    and
        K->>A: consume (dedupe by eventId)
        A->>A: increment new-member rollup (read model)
    end
```

Current topics (`events-contract`): `member.registered.v1`,
`payment.recorded.v1`, `seat.allocated.v1`, `subscription.expiring.v1`,
`waitlist.seat-available.v1`. `tenantId` is the Kafka partition key (keeps a
tenant's events ordered); consumers restore it into `TenantContext` before
handling, and retry with backoff before landing in `<topic>.DLT`.

## 5. Multi-tenancy resolution

Shared database *per service*, shared collections, `tenantId` discriminator
on every document — not database-per-tenant.

```mermaid
flowchart LR
    req(["Incoming request"]) --> filter["TenantResolutionFilter<br/>(platform-core servlet Filter)"]
    filter --> h{"X-Tenant-Id<br/>header?"}
    h -->|yes| ctx["TenantContext<br/>(ThreadLocal)"]
    h -->|no| sub{"Subdomain<br/>&lt;slug&gt;.libraryapp.com?"}
    sub -->|yes| ctx
    sub -->|no| jwt{"JWT claim<br/>tenant_id?"}
    jwt -->|yes| ctx
    ctx --> repo["TenantAwareRepository"]
    repo --> mongo[("Mongo — every filter<br/>includes { tenantId }")]
```

Propagation off the request thread: `@Async` copies `TenantContext` via a
`TaskDecorator`; `@Scheduled` jobs iterate active tenants explicitly; Kafka
consumers restore tenant from the `EventEnvelope`. Every collection's compound
index begins with `tenantId`.

## 6. Service responsibility summary

| Service | Port | Role | Data store | Why split / not split |
|---|---|---|---|---|
| gateway | 8080 | routing (`/api/v1/**` + `/api/**`), JWT signature check, per-tenant + per-IP rate limit (Redis token bucket), circuit breaker + timeout per route | — (stateless) | Reactive edge; shares no code with the MVC stack |
| service-core | 8081 | identity, library, membership, operations, billing, expenses, marketing; stages outbound events in `outbox_events` for `OutboxRelay` to deliver | Mongo (core DB, incl. outbox) | Seat allocation spans membership+library+billing in one transaction — splitting would force sagas/2PC for no gain |
| service-notifications | 8082 | WhatsApp/SMS/Email send, retry, DLQ, idempotency | Mongo (log + DLQ) | Async, slow, third-party-rate-limited — must never block the write path |
| service-analytics | 8083 | CQRS read models, dashboards | Mongo (read-model DB), Redis (dashboard cache) | Read-heavy aggregation kept off the transactional write path |

## 7. Reliability & Observability

Added on top of the MVP baseline once the system had real write paths worth
protecting (payments) and a real failure mode worth guarding against (a
downstream service or the broker being unavailable). Each item is deliberately
the smallest mechanism that closes a real gap — see the "why" in each bullet
before reaching for something heavier.

- **Structured, correlatable logging.** `MdcContextFilter` (platform-core) puts
  `requestId`/`tenantId`/`userId` into SLF4J's MDC on every request;
  `RequestIdFilter` mints/forwards `X-Request-Id` at the gateway so one id
  threads through gateway → service → logs. `LOG_FORMAT=ecs` switches console
  output to structured JSON (Promtail ships it to Loki, see
  `docker-compose.observability.yml`); local dev stays human-readable, with the
  same fields folded into the console pattern. `GlobalExceptionHandler` logs
  every handled exception (`WARN` for 4xx, `ERROR` with stack trace for 5xx) —
  the client sees a generic message, the log has everything needed to debug it.
- **Transactional outbox** (`service-core/messaging/outbox`). Domain events used
  to go straight to `kafkaTemplate.send()` in the request path — a broker
  hiccup silently dropped the event with no retry. Now `KafkaDomainEventPublisher`
  writes an `OutboxEvent` (fast, reliable local Mongo insert) and returns;
  `OutboxRelay` polls `PENDING` events on a schedule, delivers them to Kafka,
  and retries with backoff on failure, marking `FAILED` (and logging loudly)
  only after `app.outbox.max-attempts` is exhausted. Not full ACID (this Mongo
  isn't a replica set, so the domain write and the outbox write aren't one
  transaction) — a deliberate, documented tradeoff against the complexity of
  running Mongo as a replica set for this scale.
- **`Idempotency-Key` on payment writes.** `POST /api/payments` is annotated
  `@Idempotent` (platform-core); a caller that resends the same request with the
  same key header gets the original response replayed from Redis instead of
  recording the payment twice — the concrete failure mode being guarded against
  is a reception clerk's flaky connection retrying a charge. Opt-in (no header,
  no caching) and best-effort (no in-flight lock) — proportionate to a
  reception-desk traffic pattern, not a payment-gateway one.
- **Circuit breaker + timeout per gateway route** (Resilience4j, via
  `spring-cloud-starter-circuitbreaker-reactor-resilience4j`). Each route
  (`core`/`notifications`/`analytics`) trips its breaker after a configurable
  failure rate and fails fast to a 503 fallback instead of every gateway worker
  queuing on a service that will never answer in time. State transitions
  (`CLOSED`→`OPEN`→`HALF_OPEN`) are logged so a downstream outage shows up in
  logs the moment it starts, not when a customer complains.
- **Health/readiness probes.** `management.endpoint.health.probes.enabled=true`
  exposes `/actuator/health/{liveness,readiness}` on all four services;
  `docker-compose.prod.yml` health-checks against `/readiness` and gates
  `depends_on` on `service_healthy`, so the gateway and Caddy don't come up
  before the services they front are actually able to serve traffic.
- **API versioning at the edge.** New routes `/api/v1/**` (gateway-level
  `RewritePath`, stripping the version segment before forwarding) sit alongside
  the existing bare `/api/**` routes. The version boundary lives in gateway
  config, not in every controller — a future breaking API change gets a `v2`
  route without touching service code, and `/api/**` remains a back-compat
  alias during migration rather than a second permanent contract.

## 8. Deferred

Not part of the MVP baseline (see [Milestones/FUTURE.md](Milestones/FUTURE.md)):
schema registry, further service splits, Kubernetes, a Mongo replica set (which
would upgrade the outbox above to full ACID via multi-document transactions).
Observability (Prometheus/Grafana/Loki + tracing) exists as an opt-in compose
file (`docker-compose.observability.yml`), not wired into the baseline stack.
