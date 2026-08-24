# 4 · Design Patterns & Concurrency

Patterns are claimed only where they earn their place.

| Pattern | Where | Why |
|---------|-------|-----|
| **Aggregate root** | `Library` owns rooms→seats/shifts, plans, members | One consistent entry to the master-data graph; lookups centralised (`room(id)`, `roomOfSeat(id)`). Operational records live outside it so it stays small. |
| **Facade** | `LibraryManagementService` | The owner's single console. Thin controllers, and the place cross-cutting reads (dues, dashboard) are composed. |
| **Manager per concern** (cohesion) | `SeatAllocation`, `Billing`, `Attendance`, `Expense` | Each owns one concern's data + rules. Billing never leaks into allocation; a new concern is a new manager, not a bigger god-class. |
| **Strategy** | `AllocationStrategy` → `FixedSeatStrategy`, `FloatingStrategy` | The two modes differ in rule AND concurrency mechanism; the manager never `if (mode==…)`. New mode = new class. |
| **State** (enum transition table) | `SubscriptionStatus` + `Subscription.transition()` | Lifecycle rules in one table; illegal transitions rejected everywhere at once. |
| **Observer** | `ActivityListener` (+ `ConsoleActivityLog`) | The owner's live activity feed / audit trail. Side-effects (feed, receipts, notifications) stay out of the core operations. |
| **Command / Value object** | `AllocateSeatCommand`, `Dashboard` (read-model) | Immutable request + immutable snapshot; easy to log, validate, and (with a request-id) dedupe. |

## Concurrency (pure `java.util.concurrent`)

Single process, in-memory. Rule: **lock the smallest thing actually contended.**

**FIXED seat — lock-free.**
```java
if (heldBy.putIfAbsent(seatId + "@" + shiftId, sub.id()) != null)
    throw new SeatUnavailableException(sub.seatId());
```
`putIfAbsent` on a `ConcurrentHashMap` is atomic: exactly one thread inserts;
the rest see a non-null previous value. No lock, no blocking — the critical
section is a single map key.

**FLOATING capacity — striped lock.**
```java
lock(room@shift);                                   // ReentrantLock per room+shift
try {
    if (occupants.size() >= room.capacity()) throw new SeatUnavailableException(...);
    occupants.add(sub.id());
} finally { unlock(); }
```
"Count-then-claim" can't be a single atomic op, so it needs a lock — but striped
per `room@shift`, so different rooms/shifts never block each other. A single
global lock would serialise the whole library.

**Attendance** check-in is a small `synchronized` count-then-add against room
capacity — the same count-then-claim shape, low contention.

### Proven by the demo
20 members race for one seat → **exactly one** wins (`putIfAbsent`).

## What I deliberately did NOT do

- **A global lock on the service** — correct but kills parallelism across rooms.
- **A god `Library` class** holding all logic — split into aggregate + managers.
- **DB / Redis / Kafka** — this is an in-memory LLD. At multi-process scale the
  map-claim becomes a **DB unique index** and the lock a **distributed lock**, and
  the `ActivityListener` a **message bus** — but that's the HLD boundary; I state
  it and stop.
- **A State class per status** — a 4-state enum table is enough.
