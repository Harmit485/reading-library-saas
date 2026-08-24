# M10 — Deferred items (privacy, GST, routing, dashboards, polish)

**Status: complete and runtime-verified** (API + browser). Builds on M0–M9.
Nothing committed (per project convention).

## What was built

### 1. Aadhaar full-number encryption-at-rest
- **Found & fixed a real leak**: registration copied the whole payload into
  `customFields`, so the full ID number *was* stored in plaintext despite the
  masked field. It is now stripped before save.
- `platform-core/crypto/FieldCipher`: AES-256-GCM, random 96-bit IV per value,
  stored as `base64(iv‖ciphertext)`. Key from `AADHAAR_ENC_KEY` (base64, 32 B);
  absent/invalid key → cipher disabled and only the mask is stored — the
  platform never silently keeps plaintext.
- Member stores `idProofNumberMasked` (display) + `idProofNumberEncrypted`
  (`@JsonIgnore`, never serialized). Owner-only reveal endpoint
  `GET /api/members/{id}/id-proof-number`; every call writes an
  `ID_PROOF_REVEALED` audit event. Profile page gets a "Reveal full number
  (audited)" link that auto-hides after 15 s.

### 2. DPDP data-subject export & erasure
- **Export** — `GET /api/members/{id}/export` (owner-only) composed in
  service-core from public read APIs, dashboard-style: profile + custom fields +
  all subscriptions (new `MembershipQuery.memberExport`), payment history (new
  `BillingQuery.paymentsByMember`), attendance (new `OperationsQuery`, the
  operations module's first public API). Frontend downloads it as JSON.
- **Erasure** — `POST /api/members/{id}/erase` (owner-only): anonymizes name,
  clears mobile/custom fields/ID numbers, deletes photo + ID scan from object
  storage (new `FileStorage.delete`), sets `erased`/`erasedAt`. Blocked with a
  400 while a subscription is ACTIVE/PAUSED. Financial records survive,
  de-identified. **The `MEMBER_ERASED` audit event deliberately contains no
  PII** — the audit log is immutable, so anything written there would outlive
  the erasure. Profile page gets a Privacy panel (export / erase with confirm).

### 3. GST report
- `GET /api/payments/reports/gst?month=YYYY-MM&ratePercent=18` — collections
  treated as GST-inclusive (B2C norm): `taxable = net × 100/(100+rate)`; tax
  split CGST/SGST (intra-state). Includes refunds netting, receipt count, mode
  split, GSTIN/legal name from the billing profile. New
  `PaymentRepository.findRefundsInRange`. Frontend: GST summary panel on the
  Dues page with a month picker.

### 4. Grafana dashboards-as-code
- `deploy/observability/grafana/dashboards.yml` (file provider) +
  `dashboards/service-overview.json`: request rate, mean latency, 5xx rate, JVM
  heap, CPU, services-up stat — all keyed by the `service` label set in
  prometheus.yml. Auto-provisioned into a "Reading Library" folder on startup.

### 5. Wildcard-subdomain tenant routing (completed for real)
- **Found & fixed**: subdomain resolution bound the *slug* into TenantContext,
  which everywhere else holds the *tenant id* — so subdomain routing could never
  match data. New `TenantSlugResolver` port in platform-core, implemented in
  module-identity (60 s in-memory cache, misses cached too); the filter now
  binds the mapped id, or nothing for unknown subdomains.
- **Cross-tenant guard** in `JwtAuthenticationFilter`: a token whose tenant
  claim contradicts the host/header-resolved tenant is treated as
  unauthenticated (→ 403 on protected routes) instead of silently operating on
  the other tenant's data.
- Gateway `default-filters: PreserveHostHeader` so the original Host reaches
  the services.

### 6. UI polish
- Top nav: no more mid-word wrapping (13 links) — nowrap links, horizontal
  scroll on overflow, `max-w-6xl` chrome, name hidden below `lg`.
- Member profile: Privacy panel, audited-reveal link, "ID scan" no longer says
  "On file" after erasure deleted the file.

## Verified (2026-07-05, tenant `book-nook`)
- **Encryption**: registered with Aadhaar `1234…9012` → API shows only
  `XXXX XXXX 9012`, `customFields` has no number, Mongo doc has ciphertext and
  `JSON.stringify(doc)` contains no plaintext; reveal returned the full number
  and produced an `ID_PROOF_REVEALED` audit event.
- **Erasure**: blocked 400 on a member with an ACTIVE subscription; succeeded on
  one without — name → "Erased member", mobile/customFields/mask/ciphertext all
  gone at rest, audit shows only the membership id. Browser flow (confirm →
  badge) verified; export JSON downloaded.
- **GST**: July 2026 → gross ₹3400, taxable ₹2881.36, CGST=SGST=₹259.32 @9%,
  mode split CASH 2200/UPI 1200 — math checks out; panel rendered in browser.
- **Dashboards**: `service-overview` visible via Grafana search API in the
  provisioned folder; panel PromQL returns per-service series.
- **Subdomain routing** (via gateway with Host header): `book-nook.libraryapp.com`
  + matching JWT → 200 with book-nook's rooms; same JWT on
  `focus-hub.libraryapp.com` → 403; unknown subdomain and plain localhost fall
  back to the JWT claim → 200; public page unaffected.
- **Regression**: full backend build + service-core tests (incl. ArchUnit)
  green; frontend typecheck green; Playwright smoke `1 passed`.

## Deferred
- CQRS-ifying heavy dashboards (Redis-cached composition is comfortably fast at
  this scale; revisit when a tenant's payment volume makes the in-memory
  aggregation noticeable — see FUTURE.md).
- Redis-backed slug cache (in-memory per instance is fine for a single VM).
- GST report as downloadable PDF/CSV; GSTR-1 format export.
- Frontend page for browsing the export bundle (currently a JSON download).
