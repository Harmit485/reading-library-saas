# 2 · Core Flows (an owner's day)

Everything goes through `LibraryManagementService`, and every step is announced
to the activity feed.

## 2.1 Morning setup (master data)

1. Create `Library` with an `Owner`.
2. `addRoom` — e.g. *Fixed Hall* (seats S1–S5, Morning shift, ANY), *Floating
   Zone* (capacity 2, Morning), *Ladies Hall* (seats L1–L2, FEMALE).
3. `addPlan` — *Fixed Monthly* ₹1500 (FIXED), *Floating Monthly* ₹1200 (FLOATING).

## 2.2 Onboard + allocate

4. `onboardMember` — Asha, Bala, Chirag, Diya…
5. `allocateSeat`:
   - resolve member / plan / room / shift,
   - **gender policy** then **no-overlap** pre-checks,
   - strategy `claim` (the atomic no-double-book step),
   - store the `ACTIVE` subscription (price snapshotted from the plan).

   Rules the owner leans on (both refuse cleanly):
   - a second member on an already-held seat → `SeatUnavailable`,
   - a male member into the Ladies Hall → `GenderPolicy`.

## 2.3 Collect money

6. `collectPayment(member, subscription, amount, mode)` — full or **partial**.
   The `BillingManager` remembers how much each subscription has paid; the
   difference from the snapshotted price is the **due**.

## 2.4 Run the day

7. `checkIn(member, room)` / `checkOut(member)` — the `AttendanceManager` refuses
   a check-in once the room hits **live capacity**, and tracks who's in.
8. `recordExpense(category, amount, note)` — rent, electricity, salaries…

## 2.5 The one screen — `dashboard()`

The facade composes a read-model from all four managers:

| Number | Source |
|--------|--------|
| Active members, occupancy per shift | `SeatAllocationManager` |
| Currently checked-in | `AttendanceManager` |
| Revenue today / month | `BillingManager` |
| Outstanding dues | facade: Σ `max(0, price − paidFor(sub))` over active subs |
| Expenses this month, **net profit** | `ExpenseManager` (+ billing) |

## 2.6 Churn — cancel

9. `cancelSubscription` → state machine moves `ACTIVE→CANCELLED`, the strategy
   **releases the seat** (bookable again), the feed records it.

## 2.7 Why a facade + managers (the design question)

- A single **facade** gives the owner one coherent API and is where
  **cross-cutting** reads (dues, dashboard) are composed.
- Each **manager owns one concern's data** and its rules, so billing logic never
  leaks into allocation, attendance never touches payments, etc. Cohesive units,
  easy to test in isolation, easy to extend (add a `ReportManager` without
  touching the others).
- The **activity feed** (Observer) keeps side-effects (audit, notify, receipt)
  out of the core operations.
