# 3 · Diagrams

## 3.1 Class diagram

```mermaid
classDiagram
    class LibraryManagementService {
        <<Facade>>
        +addRoom() +addPlan() +onboardMember()
        +allocateSeat(cmd) Subscription
        +collectPayment(...) Payment
        +checkIn() +checkOut()
        +recordExpense(...)
        +cancelSubscription(id)
        +dashboard() Dashboard
    }
    class Library {
        <<Aggregate root>>
        +addRoom() +addPlan() +addMember()
        +room(id) +plan(id) +member(id)
        +roomOfSeat(seatId)
    }
    class SeatAllocationManager {
        +allocate(cmd) +cancel(id) +pause/resume
        +activeSubscriptions() +occupancyByShift()
        -enforceGenderPolicy() -guardNoOverlap()
    }
    class BillingManager { +record() +paidFor(sub) +revenue(from,to) }
    class AttendanceManager { +checkIn() +checkOut() +currentlyCheckedIn() }
    class ExpenseManager { +record() +total(from,to) }
    class AllocationStrategy {
        <<interface>>
        +claim(sub,room,shift) +release(...)
    }
    class FixedSeatStrategy
    class FloatingStrategy
    class ActivityListener { <<interface>> +onActivity(msg) }

    class Owner
    class Room { +addSeat() +addShift() +findSeat() +findShift() }
    class Seat
    class Shift { +overlaps(other) }
    class Plan
    class Member
    class Subscription {
        -SubscriptionStatus status
        +pause() +resume() +cancel() +expire()
    }
    class Payment
    class Attendance { +checkOut() +checkedIn() }
    class Expense

    LibraryManagementService --> Library
    LibraryManagementService --> SeatAllocationManager
    LibraryManagementService --> BillingManager
    LibraryManagementService --> AttendanceManager
    LibraryManagementService --> ExpenseManager
    LibraryManagementService --> ActivityListener : notifies
    SeatAllocationManager --> AllocationStrategy : per mode
    AllocationStrategy <|.. FixedSeatStrategy
    AllocationStrategy <|.. FloatingStrategy
    Library "1" --> "1" Owner
    Library "1" --> "*" Room
    Library "1" --> "*" Plan
    Library "1" --> "*" Member
    Room "1" --> "*" Seat
    Room "1" --> "*" Shift
    Subscription --> Member
    Subscription --> Plan
    Subscription --> Seat
    Subscription --> Shift
    Payment --> Subscription
    Attendance --> Member
```

## 3.2 Subscription state machine (State pattern via enum table)

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : allocate
    ACTIVE --> PAUSED : pause
    PAUSED --> ACTIVE : resume
    ACTIVE --> CANCELLED : cancel
    PAUSED --> CANCELLED : cancel
    ACTIVE --> EXPIRED : term ends
    PAUSED --> EXPIRED : term ends
    CANCELLED --> [*]
    EXPIRED --> [*]
```

## 3.3 Allocate — sequence (no double-booking)

```mermaid
sequenceDiagram
    participant O as Owner
    participant F as LibraryManagementService
    participant A as SeatAllocationManager
    participant St as AllocationStrategy
    participant Feed as ActivityListener

    O->>F: allocateSeat(cmd)
    F->>A: allocate(cmd)
    A->>A: enforceGenderPolicy + guardNoOverlap
    A->>St: claim(sub, room, shift)
    alt FIXED
        St->>St: putIfAbsent("seat@shift") — atomic
    else FLOATING
        St->>St: lock(room@shift); size < capacity ?
    end
    alt taken / full
        St-->>F: throw SeatUnavailable
    else ok
        A-->>F: Subscription (ACTIVE)
        F->>Feed: onActivity("allocated …")
    end
```

## 3.4 Dashboard — composition (read-model)

```mermaid
flowchart LR
    D["dashboard()"] --> A[SeatAllocationManager<br/>active members, occupancy]
    D --> B[BillingManager<br/>revenue, paidFor→dues]
    D --> T[AttendanceManager<br/>currently in]
    D --> E[ExpenseManager<br/>month expenses]
    D --> R["Dashboard (read-model)<br/>+ net profit"]
```
