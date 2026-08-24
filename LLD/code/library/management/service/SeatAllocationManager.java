package library.management.service;

import library.management.exception.GenderPolicyException;
import library.management.exception.NotFoundException;
import library.management.exception.ShiftOverlapException;
import library.management.model.AllocateSeatCommand;
import library.management.model.AllocationMode;
import library.management.model.Gender;
import library.management.model.Library;
import library.management.model.Member;
import library.management.model.Plan;
import library.management.model.Room;
import library.management.model.Shift;
import library.management.model.Subscription;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Owns subscriptions and the seat-occupancy indexes. Enforces the allocation
 * rules (gender, shift-overlap) and guarantees no double-booking via the
 * per-mode {@link AllocationStrategy}. Reads master data from the {@link Library}.
 */
final class SeatAllocationManager {

    private final Library library;
    private final Map<String, Subscription> subscriptions = new ConcurrentHashMap<>();
    private final Map<AllocationMode, AllocationStrategy> strategies = new EnumMap<>(AllocationMode.class);

    SeatAllocationManager(Library library) {
        this.library = library;
        strategies.put(AllocationMode.FIXED, new FixedSeatStrategy());
        strategies.put(AllocationMode.FLOATING, new FloatingStrategy());
    }

    Subscription allocate(AllocateSeatCommand cmd) {
        Member member = library.member(cmd.memberId());
        Plan plan = library.plan(cmd.planId());
        Room room = library.room(cmd.roomId());
        Shift shift = room.findShift(cmd.shiftId())
                .orElseThrow(() -> new NotFoundException("shift " + cmd.shiftId()));

        enforceGenderPolicy(room, member);
        guardNoOverlap(member, shift);

        String seatId = plan.mode() == AllocationMode.FIXED ? resolveSeat(room, cmd) : null;
        Subscription sub = Subscription.create(member, plan, room, seatId, shift, cmd.startDate());

        strategies.get(plan.mode()).claim(sub, room, shift);   // atomic no-double-book
        subscriptions.put(sub.id(), sub);
        return sub;
    }

    void cancel(String subscriptionId) {
        Subscription sub = subscription(subscriptionId);
        Room room = library.room(sub.roomId());
        Shift shift = room.findShift(sub.shiftId()).orElseThrow(() -> new NotFoundException("shift"));
        sub.cancel();
        strategies.get(planMode(sub)).release(sub, room, shift);
    }

    void pause(String id)  { subscription(id).pause(); }
    void resume(String id) { subscription(id).resume(); }

    List<Subscription> activeSubscriptions() {
        return subscriptions.values().stream().filter(Subscription::isActive).toList();
    }

    /** shiftId -> number of active seats, for the occupancy dashboard. */
    Map<String, Integer> occupancyByShift() {
        return activeSubscriptions().stream()
                .collect(Collectors.groupingBy(Subscription::shiftId,
                        Collectors.reducing(0, s -> 1, Integer::sum)));
    }

    Subscription subscription(String id) {
        Subscription s = subscriptions.get(id);
        if (s == null) throw new NotFoundException("subscription " + id);
        return s;
    }

    // --- rules ---

    private void enforceGenderPolicy(Room room, Member member) {
        if (room.genderPolicy() != Gender.ANY && room.genderPolicy() != member.gender()) {
            throw new GenderPolicyException("room " + room.name() + " is " + room.genderPolicy() + "-only");
        }
    }

    private void guardNoOverlap(Member member, Shift newShift) {
        for (Subscription s : activeSubscriptions()) {
            if (!s.memberId().equals(member.id())) continue;
            library.room(s.roomId()).findShift(s.shiftId())
                    .filter(held -> held.overlaps(newShift))
                    .ifPresent(held -> { throw new ShiftOverlapException(newShift.id()); });
        }
    }

    private String resolveSeat(Room room, AllocateSeatCommand cmd) {
        if (cmd.seatId() == null) throw new NotFoundException("seatId is required for a FIXED plan");
        room.findSeat(cmd.seatId()).orElseThrow(() -> new NotFoundException("seat " + cmd.seatId()));
        return cmd.seatId();
    }

    private AllocationMode planMode(Subscription sub) {
        return library.plan(sub.planId()).mode();
    }
}
