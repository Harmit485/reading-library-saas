package library.management.model;

import library.management.exception.InvalidTransitionException;

import java.time.LocalDate;
import java.util.UUID;

/**
 * A member's plan term with an allocated seat/shift. Mutable status, changed only
 * through {@link #transition} so illegal lifecycle moves are impossible.
 * {@code price} is snapshotted from the plan so later price changes don't rewrite
 * history (this is what dues are computed against). {@code seatId} is null for
 * FLOATING.
 */
public final class Subscription {

    private final String id;
    private final String memberId;
    private final String planId;
    private final String roomId;
    private final String seatId;   // null for FLOATING
    private final String shiftId;
    private final long price;
    private final LocalDate startDate;
    private final LocalDate endDate;
    private SubscriptionStatus status;

    private Subscription(String memberId, String planId, String roomId, String seatId,
                         String shiftId, long price, LocalDate startDate, LocalDate endDate) {
        this.id = UUID.randomUUID().toString();
        this.memberId = memberId;
        this.planId = planId;
        this.roomId = roomId;
        this.seatId = seatId;
        this.shiftId = shiftId;
        this.price = price;
        this.startDate = startDate;
        this.endDate = endDate;
        this.status = SubscriptionStatus.ACTIVE;
    }

    public static Subscription create(Member member, Plan plan, Room room, String seatId,
                                      Shift shift, LocalDate startDate) {
        return new Subscription(member.id(), plan.id(), room.id(), seatId, shift.id(),
                plan.price(), startDate, startDate.plusDays(plan.durationDays()));
    }

    public void pause()  { transition(SubscriptionStatus.PAUSED); }
    public void resume() { transition(SubscriptionStatus.ACTIVE); }
    public void cancel() { transition(SubscriptionStatus.CANCELLED); }
    public void expire() { transition(SubscriptionStatus.EXPIRED); }

    private void transition(SubscriptionStatus next) {
        if (!status.canTransitionTo(next)) {
            throw new InvalidTransitionException(status.name(), next.name());
        }
        this.status = next;
    }

    public boolean isActive() { return status == SubscriptionStatus.ACTIVE; }

    public String id()        { return id; }
    public String memberId()  { return memberId; }
    public String planId()    { return planId; }
    public String roomId()    { return roomId; }
    public String seatId()    { return seatId; }
    public String shiftId()   { return shiftId; }
    public long price()       { return price; }
    public SubscriptionStatus status() { return status; }

    @Override public String toString() {
        return "Subscription[" + id.substring(0, 8) + " member=" + memberId
                + " seat=" + seatId + " shift=" + shiftId + " " + status + "]";
    }
}
