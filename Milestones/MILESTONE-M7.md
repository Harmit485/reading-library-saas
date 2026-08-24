# M7 — Marketing & Public Page

**Status: complete and runtime-verified** (API + browser). Builds on M0–M6.

## What was built

### Cross-module read APIs
- **`IdentityQuery`** — resolve a tenant by public slug (or id) → `TenantView`.
- **`LibraryQuery.activePlans()`** — public pricing.
- **`MembershipQuery`** — `galleryCandidates()` (members with a target exam) and
  `occupiedSeatCount()` (for aggregate availability).
- Login now returns `tenantSlug` so the owner UI can link to its public page.

### Marketing (`module-marketing`)
- **Success gallery** — `SuccessStory` with **consent enforcement**: a story
  cannot be published without a timestamped consent record (`consentAt` +
  `consentName`); the publish call rejects otherwise. Photo upload to object
  storage; featured/ordering; auto-suggest candidates from members' target exams.
- **Public profile** — tenant-editable page content (tagline / about / amenities
  / timings / address / contact / maps).
- **Leads** — public enquiries become `Lead` records; owner lists and advances
  status (NEW → CONTACTED → CONVERTED).
- **Public page assembly** — `GET /api/public/{slug}` returns library info,
  pricing (active plans), published stories, and **aggregate live availability**
  (seats free, never seat-level). The public controller resolves the slug to a
  tenant and binds the context for the request (no header/JWT on public routes).
  `POST /api/public/{slug}/enquiry` creates a lead. Unauthenticated — served
  under `/api/public/**` (security permit-all) and the gateway edge allow-list.

### Frontend (glass)
- **Public library page** at `/p/:slug` (standalone, unauthenticated): hero with
  live availability, about, amenities, timings, pricing cards, achiever gallery,
  contact + maps, and an enquiry form.
- **Admin gallery** page (add stories, consent-and-publish, candidate suggestions,
  "view public page" link) and **Leads** page (status pipeline).

## Verified (2026-07-05, tenant `book-nook` / slug `book-nook`)
- Publish without consent → `400`; after `consent` → published.
- `GET /api/public/book-nook` (no token): name/tagline/amenities/timings, plans
  (₹1200/₹800), published story (Vikram Sen · UPSC · AIR 45), availability
  11/12 free; unknown slug → `404`.
- `POST /api/public/book-nook/enquiry` (no token) → lead created; owner sees it as
  NEW · public-page.
- Browser: the public page rendered all sections with correct data; submitting
  the enquiry form showed the "we'll get back to you" confirmation.

## Deferred
- Photo gallery section; video testimonial embeds; category filtering on the
  public gallery; wildcard-subdomain routing (`<slug>.libraryapp.com`) in prod
  (the `/p/<slug>` path form works today).
