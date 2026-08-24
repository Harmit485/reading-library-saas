# Deployment

Single-VM, Docker Compose runbook. Cheapest viable production path for the first
20–50 tenants (Hetzner/DigitalOcean, ~₹500–₹1500/month). No Kubernetes — see
[FUTURE.md](../Milestones/FUTURE.md).

```
Cloudflare (DNS, CDN, DDoS, free tier)
        │  *.libraryapp.com
        ▼
   Caddy (automatic HTTPS, reverse proxy)     ← deploy/caddy/Caddyfile.prod
        ▼
   gateway (Spring Cloud Gateway, :8080)      ← JWT edge check + rate limiting
        ├── service-core        (:8081)  transactional API + Mongock migrations
        ├── service-notifications (:8082)  Kafka consumers
        └── service-analytics   (:8083)  CQRS read models
                │
        ┌───────┴────────────────────────────┐
   MongoDB (per-service DBs)   Redis    Redpanda (Kafka)    MinIO / Cloudflare R2
```

## Files

| File | Purpose |
|------|---------|
| `docker-compose.yml` | datastores + event bus (Mongo, Redis, Redpanda, MinIO) |
| `docker-compose.prod.yml` | overlay: the four JVM services (built from Dockerfiles) + Caddy |
| `docker-compose.observability.yml` | opt-in Prometheus + Loki + Promtail + Grafana |
| `backend/<service>/Dockerfile` | multi-stage build (JDK build stage → JRE runtime) |
| `deploy/caddy/Caddyfile.prod` | TLS + reverse proxy to the gateway container |
| `deploy/backup/mongo-backup.sh` | nightly `mongodump` → object storage |

## First-time bring-up

```bash
git clone <repo> /opt/reading-library && cd /opt/reading-library
cp .env.example .env
# Edit .env — at minimum set a real JWT_SECRET and Mongo/MinIO credentials:
#   openssl rand -base64 32   # JWT_SECRET, AADHAAR_ENC_KEY
# Bring up the whole stack (datastores first, then the services build & start):
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

`service-core` runs Mongock migrations on startup (tracked in the
`mongockChangeLog` collection) so schema/indexes converge automatically. Logs are
ECS-structured JSON in prod (`LOG_FORMAT=ecs`, the default in the prod overlay),
each line tagged with `requestId` / `tenantId` / `userId`.

Verify:

```bash
curl -fsS http://localhost/actuator/health      # via Caddy → gateway
docker compose ps                                 # all healthy
```

> **Building behind a TLS-intercepting proxy (e.g. corporate Netskope):** the
> image build runs Gradle inside the container, whose JVM truststore won't trust
> the proxy's MITM CA, so dependency downloads fail with a PKIX error. Either
> build on a normal network / in CI (the intended path — GitHub Actions →
> registry), or inject the corporate root CA into the build stage
> (`keytool -importcert -cacerts -storepass changeit -file corp-ca.pem`). The
> committed Dockerfiles are kept CA-free so they stay portable.

## TLS

Caddy obtains and renews certificates automatically. Point `*.libraryapp.com` and
`libraryapp.com` at the VM, then uncomment the domain block in
`deploy/caddy/Caddyfile.prod` and set your email. Wildcard tenant subdomains need
the Cloudflare DNS plugin (Caddy built `--with github.com/caddy-dns/cloudflare`).

## Observability (optional)

```bash
docker compose -f docker-compose.observability.yml up -d
# Grafana → http://localhost:3000 (admin/admin). Prometheus is the default
# datasource and scrapes /actuator/prometheus on all four services; Loki holds
# the structured logs shipped by Promtail from the service containers.
```

## Backups (MongoDB)

- Nightly `mongodump` → object storage (R2) via cron on the VM; retain 14 daily +
  8 weekly (remote lifecycle rules) and 3 local (`LOCAL_RETENTION_DAYS`).
  ```cron
  0 2 * * *  cd /opt/reading-library && set -a && . ./.env && set +a && \
             MONGO_URI="mongodb://root:$MONGO_ROOT_PASSWORD@localhost:27017/?authSource=admin" \
             BACKUP_BUCKET=libraryapp-backups \
             deploy/backup/mongo-backup.sh >> /var/log/mongo-backup.log 2>&1
  ```
- **Restore drill (do this monthly):** restore the latest archive into a throwaway
  Mongo and spot-check counts.
  ```bash
  BACKUP_KEY=mongo/<stamp>.archive.gz MONGO_URI="mongodb://root:pass@staging:27017/?authSource=admin" \
    deploy/backup/mongo-restore.sh
  ```
- The `audit_events` collection is append-only — back it up, never mutate it.

## Deploy flow (CI)

1. GitHub Actions builds & pushes each service image to the registry on merge to
   `main` (SHA + semver tags).
2. Manual approval gate for production.
3. VM pulls the tagged images and `docker compose -f docker-compose.yml -f
   docker-compose.prod.yml up -d` (no `--build` — use the registry images).

## Rollback

- App: redeploy the previous image tag.
- Data: Mongock change units are ordered and recorded; write reversible
  `@RollbackExecution` for any destructive migration. For data loss, restore the
  most recent backup (see restore drill).

## Smoke test after deploy

```bash
cd frontend && E2E_BASE_URL=https://<your-domain> pnpm e2e   # login→register→allocate→pay
```
