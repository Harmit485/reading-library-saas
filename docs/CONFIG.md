# Tenant Configuration Reference

Every knob a tenant can change, its default, and its impact. Configurable fields
are served to the frontend via `GET /config/fields/{entity}` and validated
server-side by `FieldConfigValidator` — never hardcoded.

> Scaffold: this lists the intended knobs and defaults from the brief. Values are
> wired into the config framework starting in M0.

## Field configuration (per configurable entity)

Applies to `Student`, `Subscription`, `Expense`, and other configurable
entities. For each known field a tenant sets:

| Property | Meaning | Default |
|----------|---------|---------|
| `required` | Field must be filled | per-field (below) |
| `visible` | Field shown in forms | `true` |
| `label` | Display name override | field's name |
| `helpText` | Helper text | none |
| `validationPattern` | Optional regex | none |

Custom fields: tenant-defined, typed (`TEXT`, `NUMBER`, `DATE`, `DROPDOWN`,
`BOOLEAN`, `FILE_UPLOAD`), stored in the entity's `customFields` sub-document.

### Student field defaults

| Field | Default |
|-------|---------|
| Full name, DOB, gender, primary mobile, permanent address, guardian name + mobile, ≥1 ID proof, house-rules ack, T&C acceptance | **mandatory** |
| Email, alternate mobile, blood group, education, target exam, reference, source, marketing consent, photo consent | optional |
| Aadhaar | stored **masked** (`XXXX XXXX 1234`) by default; full-number storage is an explicit opt-in with field-level encryption (see SECURITY.md) |

## Operational knobs

| Knob | Default | Impact |
|------|---------|--------|
| Backdating window | 30 days | Max age of a `recordedFor` date on payments/expenses/check-ins/subscriptions. Every backdated entry is audited. |
| Default payment mode | CASH | Reception default; UPI/Card/Bank recorded with reference, no gateway. |
| Receipt series start | 1 | Lets a tenant continue an existing paper receipt series. Receipts are gap-free per tenant. |
| ID upload at reception | optional | Staff may mark "original verified, upload pending"; a follow-up task auto-created to upload the scan within N days. |
| ID follow-up window (N) | 7 days | Deadline for the pending-scan task. |
| Security deposit | off | Whether a refundable deposit is collected; refundable flag configurable. |
| Gender room enforcement | strict | Whether LADIES/GENTS room policy is hard-enforced or advisory. |
| Max pause days (subscription) | tenant-set | Cap on cumulative pause duration. |
| Waitlist claim window | 24h | Time the next-in-queue has to claim a released seat. |
| Self-serve student portal | off | Whether members can log in; subscriptions work without member login. |
| Aadhaar full-number storage | off | Opt-in; enables encrypted-at-rest full number. |

## Seeded defaults on tenant creation

Default rooms, shifts, and plan templates; default expense categories (Rent,
Electricity, Water, Internet, Salary, Housekeeping, Repairs, Furniture,
Stationery, Marketing, Utilities, GST, Misc); default notification templates.
Owners override any of these after onboarding.
