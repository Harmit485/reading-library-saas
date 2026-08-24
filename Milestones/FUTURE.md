# Future / Deferred

Things deliberately NOT in the MVP, with the concrete trigger that would justify
adding them. If you're tempted to add one of these early, check the trigger
first.

| Deferred | Trigger to add it |
|----------|-------------------|
| Observability stack (Prometheus/Grafana/Loki + distributed tracing → Tempo) | Ship as an opt-in `docker-compose.observability.yml`. Add the moment we have >1 environment to operate or start debugging cross-service latency. Actuator/Prometheus endpoints are already exposed; this is the collection/visualization layer. |
| Schema registry for Kafka events (Avro/JSON Schema) | Event payloads start changing often or a third consumer appears and we need enforced compatibility. Today `events-contract` (a shared library) is the contract — good enough for one team. |
| Extract another service (e.g. billing, operations) | That service needs independent scaling or deploy cadence, OR one VM can't hold the load. Billing would need a saga with membership — only worth it under real pressure. |
| Kubernetes | Multiple VMs + autoscaling become cheaper/simpler than one big VM. Not before ~hundreds of tenants. |
| Kafka (real, replacing Redpanda) | We outgrow a single Redpanda node or need an ecosystem tool that only targets Apache Kafka. The Kafka API is identical, so this is a swap, not a rewrite. |
| Payment gateway integration | Tenants ask to collect online payments (currently CASH-first with manual references). |
| Read replicas / sharding | Aggregation queries slow down under load that Redis caching + the CQRS read models can't absorb. |
| Full-text search engine | Member/expense search outgrows Mongo text indexes. |
| Outbox pattern for event publishing | We observe lost events under crash-between-DB-write-and-publish. Add a transactional outbox in `service-core` (write event + data in one Mongo txn, relay to Kafka). Noted now because it's the correct next reliability step. |

**What we deliberately did NOT do:** split the transactional domain
(identity/library/membership/operations/billing) — it stays in `service-core`
because splitting it forces distributed transactions. See
[DECISIONS.md](../DECISIONS.md).
