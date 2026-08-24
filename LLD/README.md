# LLD — Library Management System

> Low-level design for the system an **owner** uses to run a self-study /
> reading library and **track everything in one place**: members, rooms & seats,
> subscriptions, payments & dues, daily attendance, expenses, and a dashboard.
> **Pure object-oriented Java, all in-memory** — no DB, no framework. Compiles
> and runs with `javac`. Sized for a **~90-minute** LLD interview.

## The prompt

> *"Design a **management system for a self-study library**. As the owner I need
> to run the whole place from one console: register members, set up rooms/seats/
> shifts/plans, allocate seats on a plan, collect payments and track dues, do
> daily check-in/out, record expenses, and see a live dashboard of what's
> happening. Model the classes and write working, in-memory Java."*

Seat allocation (and never double-booking a seat) is **one** capability among
several — not the whole system.

## How to read this folder

| File | What it is |
|------|-----------|
| [00-problem-statement.md](00-problem-statement.md) | **The prompt as an interviewer poses it** — phased reveal + what they grade |
| [01-requirements.md](01-requirements.md) | Clarifying questions, scope, functional + non-functional requirements, the domain model |
| [02-flow.md](02-flow.md) | The owner's-day flows (setup → run the day → dashboard) |
| [03-diagrams.md](03-diagrams.md) | Class diagram, subscription **state machine**, allocate + dashboard sequences |
| [04-patterns.md](04-patterns.md) | Facade, Strategy, State, Observer, Aggregate + the concurrency design |
| [code/](code/library/management) | Runnable Java — the classes you'd write, plus a demo of a full owner's day |

## Package layout

```
library.management
├── model/       Library (aggregate root), Owner, Room, Seat, Shift, Plan, Member,
│                Subscription, Payment, Attendance, Expense, AllocateSeatCommand,
│                Dashboard  +  enums (Gender, AllocationMode, SubscriptionStatus,
│                PaymentMode, ExpenseCategory)
├── exception/   domain exceptions (→ HTTP codes)
├── service/     LibraryManagementService (facade)  +  concern managers
│                (SeatAllocation, Billing, Attendance, Expense),
│                AllocationStrategy (Fixed/Floating), ActivityListener (observer)
└── app/         LibraryDemo (owner's day) + ConsoleActivityLog
```

## Design in one picture

- **`Library`** is the aggregate root — the owner's master data (rooms→seats/shifts,
  plans, members).
- **`LibraryManagementService`** is the **one console** (Facade). Every owner
  action goes through it; it composes four **concern managers**, each owning its
  own records:
  - `SeatAllocationManager` — subscriptions + the **no-double-book** guarantee.
  - `BillingManager` — payments + dues.
  - `AttendanceManager` — check-in/out + live capacity.
  - `ExpenseManager` — expenses.
- Every action is announced to an **`ActivityListener`** (Observer) — the owner's
  live activity feed / audit trail.
- `dashboard()` composes all four into one read-model: active members, occupancy,
  who's in, revenue, dues, and month P&L.

**The one hard invariant** (seat never double-booked) is enforced with pure Java
concurrency — lock-free `putIfAbsent` for FIXED seats, a striped `ReentrantLock`
for FLOATING capacity (details in [04-patterns.md](04-patterns.md)).

## Run it

```bash
cd LLD/code
javac $(find library -name '*.java')
java library.management.app.LibraryDemo
```

Prints the owner's activity feed for a full day, then the dashboard, then a
concurrency check (20 members race one seat → exactly 1 wins).
