package library.management.service;

import library.management.model.AllocateSeatCommand;
import library.management.model.Dashboard;
import library.management.model.ExpenseCategory;
import library.management.model.Library;
import library.management.model.Member;
import library.management.model.Payment;
import library.management.model.PaymentMode;
import library.management.model.Plan;
import library.management.model.Room;
import library.management.model.Subscription;

import java.time.LocalDate;
import java.util.List;

/**
 * The one place an owner runs the library. A facade over the domain aggregate
 * ({@link Library}) and the concern-managers (allocation, billing, attendance,
 * expenses). Every action is announced to {@link ActivityListener}s so the owner
 * has a live feed / audit trail of "everything happening".
 *
 * <p>Cross-manager rules (e.g. dues = plan price − payments) are composed here;
 * each manager owns only its own data.
 */
public final class LibraryManagementService {

    private final Library library;
    private final SeatAllocationManager allocation;
    private final BillingManager billing;
    private final AttendanceManager attendance;
    private final ExpenseManager expenses;
    private final List<ActivityListener> listeners;

    public LibraryManagementService(Library library, ActivityListener... listeners) {
        this.library = library;
        this.allocation = new SeatAllocationManager(library);
        this.billing = new BillingManager();
        this.attendance = new AttendanceManager();
        this.expenses = new ExpenseManager();
        this.listeners = List.of(listeners);
    }

    // --- setup (master data) ---
    public Room addRoom(Room room)      { library.addRoom(room); announce("added room " + room.name()); return room; }
    public Plan addPlan(Plan plan)      { library.addPlan(plan); announce("added plan " + plan.name()); return plan; }
    public Member onboardMember(Member m) {
        library.addMember(m);
        announce("onboarded member " + m.name());
        return m;
    }

    // --- subscriptions / seats ---
    public Subscription allocateSeat(AllocateSeatCommand cmd) {
        Subscription sub = allocation.allocate(cmd);
        announce("allocated seat " + (sub.seatId() == null ? "(floating)" : sub.seatId())
                + " to " + library.member(sub.memberId()).name());
        return sub;
    }

    public void cancelSubscription(String subscriptionId) {
        Subscription sub = allocation.subscription(subscriptionId);
        allocation.cancel(subscriptionId);
        announce("cancelled subscription of " + library.member(sub.memberId()).name());
    }

    public void pauseSubscription(String id)  { allocation.pause(id);  announce("paused subscription " + shortId(id)); }
    public void resumeSubscription(String id) { allocation.resume(id); announce("resumed subscription " + shortId(id)); }

    // --- money ---
    public Payment collectPayment(String memberId, String subscriptionId, long amount, PaymentMode mode) {
        Payment p = billing.record(memberId, subscriptionId, amount, mode, LocalDate.now());
        announce("collected ₹" + amount + " from " + library.member(memberId).name() + " (" + mode + ")");
        return p;
    }

    public void recordExpense(ExpenseCategory category, long amount, String note) {
        expenses.record(category, amount, note, LocalDate.now());
        announce("recorded expense " + category + " ₹" + amount);
    }

    // --- daily operations ---
    public void checkIn(String memberId, String roomId) {
        Member m = library.member(memberId);
        attendance.checkIn(m, library.room(roomId));
        announce(m.name() + " checked in");
    }

    public void checkOut(String memberId) {
        attendance.checkOut(memberId);
        announce(library.member(memberId).name() + " checked out");
    }

    // --- the owner's single-screen view of everything ---
    public Dashboard dashboard() {
        LocalDate today = LocalDate.now();
        LocalDate monthStart = today.withDayOfMonth(1);
        List<Subscription> active = allocation.activeSubscriptions();

        int activeMembers = (int) active.stream().map(Subscription::memberId).distinct().count();
        long dues = active.stream()
                .mapToLong(s -> Math.max(0, s.price() - billing.paidFor(s.id())))
                .sum();

        return new Dashboard(
                activeMembers,
                allocation.occupancyByShift(),
                attendance.currentlyCheckedIn(),
                billing.revenue(today, today),
                dues,
                billing.revenue(monthStart, today),
                expenses.total(monthStart, today));
    }

    private void announce(String message) {
        listeners.forEach(l -> l.onActivity(message));
    }

    private static String shortId(String id) { return id.length() > 8 ? id.substring(0, 8) : id; }
}
