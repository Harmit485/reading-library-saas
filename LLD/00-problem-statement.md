# 0 · Problem Statement (as posed in an interview)

> How a real LLD / machine-coding round unfolds: a short open-ended prompt, then
> requirements revealed in phases as you ask questions. Time: ~75–90 min.
> Deliverable: **compilable, in-memory, object-oriented Java** — no database, no
> framework, no external service.

---

## The opening prompt (what the interviewer says first)

> *"Design a **management system for a self-study / reading library**. Think of
> the **owner** running the whole place from one screen. Model the classes and
> write working in-memory Java. Start with the core entities and let's build
> outward."*

Deliberately broad — you scope it by asking questions and stating assumptions.

---

## Phase 1 — Master data (the setup an owner does)

- A **library** has an **owner**, **rooms**, **plans**, and **members**.
- A **room** has **seats** and offers **shifts** (time windows, e.g. Morning
  6–12). A room may be **gender-restricted** (ladies-only) and has a **capacity**.
- A **plan** has a **price**, a **duration**, and an **allocation mode**:
  **FIXED** (a specific seat) or **FLOATING** (any free seat, capacity-bounded).
- Model these classes and their relationships; let the owner add them.

## Phase 2 — Subscriptions & seat allocation

- A member buys a plan → gets a **subscription** with an allocated seat for a
  shift.
- **Never double-book a seat** for a shift; **floating** is bounded by room
  capacity. Enforce **gender policy** and **no overlapping shifts** for a member.
- Lifecycle: **pause / resume / cancel / expire**, legal transitions only; cancel
  frees the seat.

## Phase 3 — Money (payments & dues)

- **Collect payments** (cash/UPI/…), possibly **partial** → the subscription
  carries a **due**.
- The owner must see **revenue** (today / this month) and **outstanding dues**.

## Phase 4 — Daily operations (attendance)

- Members **check in / check out**; a room can't exceed its **live capacity**.
- The owner must see **who's currently in**.

## Phase 5 — Expenses & the dashboard (the "one place")

- Record **expenses** by category (rent, electricity, …).
- Produce a **dashboard**: active members, occupancy per shift, currently
  checked-in, revenue today/month, outstanding dues, expenses, **net profit**.

## Phase 6 — Concurrency & follow-ups (usually the closer)

- *"Enrolment opens and many members hit the **same seat** at once — make
  allocation correct."* → thread-safe, **in-process** (Java concurrency, no
  Redis/DB locks). Exactly one wins.
- Discussion-only stretch: multi-library (multi-tenant), refunds & pause caps,
  waitlists, receipts/notifications (Observer), *"how would this run on 10
  servers?"* → the in-memory map/lock becomes a DB unique-index / distributed
  lock (that's the HLD boundary — name it, don't build it).

---

## What they're evaluating

| Signal | What "good" looks like |
|--------|------------------------|
| **Domain modelling** | A clean **aggregate** (`Library`) + entities with behaviour on the right class (`Subscription.cancel()`, not a service poking fields). Enums for closed sets. |
| **Structure** | A **Facade** (`LibraryManagementService`) as the single entry point; **concern managers** each owning their data — not one god-class. |
| **Abstractions** | **Strategy** for FIXED/FLOATING; **State** for the lifecycle; **Observer** for the activity feed. Named only where they earn it. |
| **Concurrency** | Correct, minimal critical section (a single map key per fixed seat; a per-room lock for floating) — not one global lock. Can explain the race. |
| **Composition** | Cross-cutting reads (dues, dashboard) composed from managers; each manager stays cohesive. |
| **Code quality** | Compiles, runs, readable; small methods; sensible exceptions mapped to error codes. |

## How to drive it (suggested order)

1. **Clarify (5–8 min):** fixed vs floating? partial payments? gender rooms?
   concurrency? multi-library? → scope + assumptions.
2. **Model (15 min):** the aggregate + entities + enums + relationships.
3. **Allocation + no-double-book (15 min):** the core behaviour + rules.
4. **Money + attendance + expenses (20 min):** the managers.
5. **Dashboard (10 min):** compose the read-model.
6. **Concurrency + wrap (10 min):** make allocation thread-safe; a `main` that
   proves it; name the follow-ups you didn't build.

---

*Reference solution to this prompt is in this folder:*
[requirements](01-requirements.md) · [flow](02-flow.md) · [diagrams](03-diagrams.md)
· [patterns](04-patterns.md) · [code](code/library/management).
