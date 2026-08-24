package library.management.model;

import java.util.Map;

/**
 * The owner's single-screen snapshot — "everything happening right now". A plain
 * read-model assembled by the management service from every manager.
 */
public record Dashboard(
        int activeMembers,
        Map<String, Integer> occupancyByShift,   // shiftId -> active seats
        int currentlyCheckedIn,
        long todayRevenue,
        long outstandingDues,
        long monthRevenue,
        long monthExpenses) {

    public long netProfit() { return monthRevenue - monthExpenses; }

    @Override public String toString() {
        return """
               ┌─ Library dashboard ─────────────────────────
               │ Active members     : %d
               │ Occupancy by shift : %s
               │ Currently checked-in: %d
               │ Revenue today       : ₹%d
               │ Outstanding dues    : ₹%d
               │ Revenue this month  : ₹%d
               │ Expenses this month : ₹%d
               │ Net profit (month)  : ₹%d
               └─────────────────────────────────────────────"""
                .formatted(activeMembers, occupancyByShift, currentlyCheckedIn,
                        todayRevenue, outstandingDues, monthRevenue, monthExpenses, netProfit());
    }
}
