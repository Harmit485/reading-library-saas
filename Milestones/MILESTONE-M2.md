# M2 — Student Registration & KYC

**Status: complete and runtime-verified** (API + browser). Builds on M0/M1.

## What was built

### Backend
- **Gap-free membership IDs** — `SequenceGenerator` (platform-core) uses atomic
  `findAndModify($inc)` for a per-tenant, gap-free series; membership IDs are
  `{LIB_CODE}-{YEAR}-{SEQ}` (e.g. `STP-2026-00001`). The lib code reaches
  membership via the `TenantProvisionedEvent` (no dependency on identity).
- **Object storage** — `FileStorage` port (platform-core) + `S3FileStorage`
  impl (service-core) against S3-compatible storage (MinIO dev / R2 prod);
  bucket auto-created on startup. Photo and ID-scan uploads streamed back through
  the app (no public bucket).
- **Photo + ID upload** — multipart endpoints; ID scan optional at reception
  (member is created with `idProofVerifiedPendingUpload = true` until a scan is
  attached — the paper-first workflow).
- **Aadhaar masking** — stored masked by default (`XXXX XXXX 1234`); full-number
  storage remains a separate opt-in (SECURITY.md).
- **QR + digital ID card** — zxing QR PNG; PDFBox one-page ID card PDF embedding
  name, membership ID, and QR.
- **CSV bulk import** — commons-csv; each row runs the same config-driven
  validation as a single registration, with a per-row success/failure summary.

Endpoints: `GET /api/members`, `GET /api/members/{id}`, `POST /api/members`,
`POST /api/members/{id}/photo`, `POST /api/members/{id}/id-proof`,
`GET /api/members/{id}/photo|qr.png|id-card.pdf`, `POST /api/members/import`.

### Frontend (glass style)
- **Members** list (gap-free IDs, ID-pending/on-file badges) with **CSV import**
  (per-row error report).
- **Member profile** — photo (webcam capture **or** disk upload via
  `PhotoCapture`), QR, **Download ID card (PDF)**, masked ID proof, ID-scan
  upload. Authenticated media fetched as blobs (`AuthImage`).
- Registration now redirects to the new member's profile to attach photo/ID.

## Verified (2026-07-05)
- API: tenant `study-point` (STP) → members `STP-2026-00001…00004`, gap-free
  across single + CSV registration; Aadhaar masked `XXXX XXXX 1234`; QR = valid
  240×240 PNG; ID card = valid PDF; photo upload/download roundtrip via MinIO;
  CSV import 3 rows → 2 created, 1 rejected ("Primary mobile has an invalid
  format").
- Browser: members list → profile (photo, QR, masked ID, KYC status) → ID-card
  PDF fetched `200`. All media flow through gateway → service-core.

## Deferred
- Aadhaar full-number encryption-at-rest (opt-in path; masking is the default).
- Editing existing member fields / re-KYC; photo content-type persistence
  (served as image/jpeg).
