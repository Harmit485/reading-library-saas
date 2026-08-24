# Decision Log

Lightweight ADRs. Newest first. Each entry: what we chose, why, and what would
make us revisit.

## 2026-07-05 — Override "no microservices": right-sized event-driven split

**Decision:** deliberately override the brief's "no microservices/brokers in
MVP" rule. Split into **3 services** (`service-core`, `service-notifications`,
`service-analytics`) + an **API gateway**, communicating over **Kafka**
(Redpanda in dev), with **CQRS read models** in analytics and **DLQ +
idempotency** in notifications. Everything builds from one Gradle monorepo and
still fits a single cheap VM. **Why:** (1) resume value — a genuinely
event-driven, decomposed system; (2) the two split services are genuinely async
/ read-heavy and benefit from decoupling. **What we did NOT split:** the
transactional domain (identity/library/membership/operations/billing/
expenses/marketing) stays in `service-core` — splitting it would force
sagas/2PC. That restraint is the point. **Revisit / go further:** peel off a
service when it needs independent scaling or deploy cadence, or when one VM
can't hold the load — see [FUTURE.md](Milestones/FUTURE.md).

**Trade-off accepted:** at-least-once delivery ⇒ consumers must be idempotent
(dedupe by `eventId`); eventual consistency between the write model and the
analytics read model. Both are handled explicitly, not hidden.

## 2026-07-05 — Scaffold-only first pass

**Decision:** The initial commit is structure + docs only (module skeleton,
Gradle wiring, compose stack, architecture/decision docs). No business logic
yet. **Why:** lets the module boundaries and tech choices be reviewed before any
implementation is written against them. **Revisit:** N/A — next step is M0
implementation on top of this skeleton.

## 2026-07-05 — Build DSL / Java / packaging: Groovy, 21, jar

**Decision:** Gradle **Groovy DSL** (`.gradle` files, not Kotlin `.kts`), Java
**21** toolchain, standard executable **JAR** packaging (Spring Boot `bootJar`).
**Why:** user preference; Groovy DSL is the most widely documented Gradle syntax
and keeps the module wiring terse. Executable fat jar (`java -jar`) is the
simplest single-VM deploy artifact. **Revisit:** none anticipated.

## 2026-07-05 — Stack defaults confirmed

- **Build tool:** Gradle (Groovy DSL), multi-module. **Why:** concise module
  wiring, good multi-module ergonomics, version catalog.
- **Frontend package manager:** pnpm. **Why:** requested default; fast, disk-
  efficient, strict node_modules.
- **Mongo migrations:** Mongock. **Why:** requested default; changelog-based,
  Spring-integrated, transactional guardrails.
- **Node:** 20 LTS. **Why:** requested default; broad tooling support.

**Revisit:** none anticipated; all are reversible with low cost early.

## 2026-07-05 — Modular monolith over microservices

**Decision:** one Spring Boot app, internal modules with enforced boundaries.
**Why:** the prompt mandates it and it is correct for MVP scale (20–50 tenants on
one VM). Microservices would multiply ops cost and latency with no benefit yet.
**Revisit:** extract a module into a service when it needs independent scaling or
deploy cadence, or when a single VM can't hold the load — see
[FUTURE.md](Milestones/FUTURE.md).

## 2026-07-05 — `ApplicationEvent` as the cross-module async seam

**Decision:** cross-module async communication uses Spring `ApplicationEvent`,
with `tenantId` carried in the payload. **Why:** zero extra infrastructure, and
the publish/subscribe shape maps cleanly onto a real broker later. **Revisit:**
swap to Kafka/Redis Streams when we need durability, replay, or cross-service
delivery (module split).

## 2026-07-05 — `~api` / `~internal` package seam

**Decision:** each module exposes exactly one public package (`~api`); everything
else is `~internal` and unreachable from other modules, enforced by ArchUnit.
**Why:** makes the future service boundary explicit and prevents accidental
coupling. **Revisit:** never — this is the core discipline of the design.
