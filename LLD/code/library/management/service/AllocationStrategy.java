package library.management.service;

import library.management.exception.SeatUnavailableException;
import library.management.model.AllocationMode;
import library.management.model.Room;
import library.management.model.Shift;
import library.management.model.Subscription;

import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Per-mode seat-claiming, encapsulating both the rule AND the concurrency
 * mechanism so {@link SeatAllocationManager} never branches on the mode. These
 * are internal to the manager (package-private).
 */
interface AllocationStrategy {
    AllocationMode mode();
    void claim(Subscription sub, Room room, Shift shift);   // throws SeatUnavailableException
    void release(Subscription sub, Room room, Shift shift);
}

/**
 * FIXED: one specific seat per shift. Correctness needs no lock — a
 * {@link ConcurrentHashMap#putIfAbsent} on {@code seat@shift} is the atomic
 * claim: first thread wins, the rest see a non-null previous value.
 */
final class FixedSeatStrategy implements AllocationStrategy {

    private final ConcurrentHashMap<String, String> heldBy = new ConcurrentHashMap<>();

    public AllocationMode mode() { return AllocationMode.FIXED; }

    private static String key(String seatId, String shiftId) { return seatId + "@" + shiftId; }

    public void claim(Subscription sub, Room room, Shift shift) {
        if (sub.seatId() == null) {
            throw new SeatUnavailableException("a FIXED plan needs a seatId");
        }
        if (heldBy.putIfAbsent(key(sub.seatId(), shift.id()), sub.id()) != null) {
            throw new SeatUnavailableException(sub.seatId());
        }
    }

    public void release(Subscription sub, Room room, Shift shift) {
        if (sub.seatId() != null) {
            heldBy.remove(key(sub.seatId(), shift.id()), sub.id());
        }
    }
}

/**
 * FLOATING: any free seat, bounded by capacity. Count-then-claim needs a lock —
 * a {@link ReentrantLock} striped per {@code room@shift}, so only bookings for
 * the same room+shift ever contend.
 */
final class FloatingStrategy implements AllocationStrategy {

    private final ConcurrentHashMap<String, ReentrantLock> locks = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Set<String>> occupants = new ConcurrentHashMap<>();

    public AllocationMode mode() { return AllocationMode.FLOATING; }

    private static String key(String roomId, String shiftId) { return roomId + "@" + shiftId; }

    public void claim(Subscription sub, Room room, Shift shift) {
        String key = key(room.id(), shift.id());
        ReentrantLock lock = locks.computeIfAbsent(key, k -> new ReentrantLock());
        lock.lock();
        try {
            Set<String> occ = occupants.computeIfAbsent(key, k -> new HashSet<>());
            if (occ.size() >= room.capacity()) {
                throw new SeatUnavailableException("room " + room.id() + " full");
            }
            occ.add(sub.id());
        } finally {
            lock.unlock();
        }
    }

    public void release(Subscription sub, Room room, Shift shift) {
        String key = key(room.id(), shift.id());
        ReentrantLock lock = locks.computeIfAbsent(key, k -> new ReentrantLock());
        lock.lock();
        try {
            Set<String> occ = occupants.get(key);
            if (occ != null) occ.remove(sub.id());
        } finally {
            lock.unlock();
        }
    }
}
