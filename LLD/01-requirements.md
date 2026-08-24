# 1 · Requirements & Scope

## 1.1 Clarifying questions (ask before coding)

| # | Question | Assumed answer |
|---|----------|----------------|
| Q1 | One library or many (multi-tenant)? | **One library** per service instance for this LLD; note that multi-library = a `Map<libraryId, Library>` on top. |
| Q2 | Fixed seat or floating? | **Both**, chosen by the plan. FIXED = a specific seat; FLOATING = any seat up to room capacity. |
| Q3 | Partial payments? | **Yes** — a subscription can be partly paid; the remainder is a **due**. |
| Q4 | Special room rules? | **Gender-restricted** rooms; **no overlapping shifts** for one member. |
| Q5 | Concurrency? | Yes — concurrent seat grabs at enrolment. **In-process** thread-safety (no external lock). |
| Q6 | What does the owner want to *see*? | A **dashboard**: active members, occupancy, who's in, revenue, dues, expenses, net. |

**Scope:** the owner's management surface — master-data setup, subscriptions +
allocation, payments/dues, attendance, expenses, dashboard. **Defer** (mention):
KYC, receipts/PDFs, notifications delivery, refunds math, waitlists, auth, and
anything distributed.

## 1.2 Functional requirements

- **FR1 Setup** — owner adds rooms (with seats + shifts), plans, and members.
- **FR2 Allocate** — allocate a seat to a member on a plan+shift → an `ACTIVE`
  subscription; **never double-book**; floating bounded by capacity; enforce
  gender + no-overlap.
- **FR3 Lifecycle** — pause / resume / cancel (frees the seat) / expire; legal
  transitions only.
- **FR4 Billing** — collect (possibly partial) payments; compute **dues** per
  subscription and **revenue** over a period.
- **FR5 Attendance** — check-in / check-out; enforce live room capacity; know who
  is currently in.
- **FR6 Expenses** — record expenses by category; total over a period.
- **FR7 Dashboard** — one composed read-model of everything above.
- **FR8 Activity feed** — every action is announced to observers (audit / feed).

## 1.3 Non-functional requirements

- **NFR1 Correctness under concurrency** — a seat is never double-booked; pure
  Java concurrency.
- **NFR2 Cohesion / low coupling** — a facade + per-concern managers; no god-class.
- **NFR3 Extensibility** — new allocation mode = new Strategy; new side-effect =
  new Listener; new report = compose in the facade.
- **NFR4 Testability** — no infrastructure; the whole thing runs in a `main`.

## 1.4 Owner API (the facade)

```java
// setup
Room   addRoom(Room);   Plan addPlan(Plan);   Member onboardMember(Member);
// subscriptions
Subscription allocateSeat(AllocateSeatCommand);
void pauseSubscription(id);  resumeSubscription(id);  cancelSubscription(id);
// money
Payment collectPayment(memberId, subscriptionId, amount, mode);
void    recordExpense(category, amount, note);
// daily ops
void checkIn(memberId, roomId);   checkOut(memberId);
// the one screen
Dashboard dashboard();
```

## 1.5 Domain model (classes & relationships)

```
Library (aggregate root)
 ├─ Owner            (1—1)
 ├─ Room  (1—*) ─┬─ Seat   (1—*)
 │               └─ Shift  (1—*)
 ├─ Plan  (1—*)      mode: FIXED | FLOATING, price, durationDays
 └─ Member(1—*)

Subscription  → Member, Plan, Room, Seat?, Shift ; status; price (snapshot)
Payment       → Member, Subscription? ; amount, mode, date
Attendance    → Member, Room ; checkInAt, checkOutAt
Expense       → category, amount, date
```

**Master data** (Library graph) is separate from **operational records**
(Subscription/Payment/Attendance/Expense), which live in their managers — so the
aggregate stays small and each manager stays cohesive.
