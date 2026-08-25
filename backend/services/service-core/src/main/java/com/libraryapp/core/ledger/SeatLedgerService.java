package com.libraryapp.core.ledger;

import com.libraryapp.billing.api.BillingQuery;
import com.libraryapp.membership.api.AllocationPeriodView;
import com.libraryapp.membership.api.MembershipQuery;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * "Who has sat in this seat, for how long, and what did it earn?"
 *
 * <p>Composed in service-core from the two modules that own the halves of the answer — membership
 * knows the occupancy periods, billing knows the money — in the same way {@code DashboardService}
 * composes its figures. Neither module has to learn about the other.
 *
 * <p>Revenue is attributed to a seat by the days it was actually occupied. That matters once a
 * member is moved mid-term: their payment belongs partly to the seat they left and partly to the
 * one they moved to, and counting it in full on both would invent money.
 */
@Service
public class SeatLedgerService {

  private final MembershipQuery membership;
  private final BillingQuery billing;

  public SeatLedgerService(MembershipQuery membership, BillingQuery billing) {
    this.membership = membership;
    this.billing = billing;
  }

  /** One member's stint in the seat. */
  public record Stint(
      String memberId,
      String memberName,
      String membershipId,
      String subscriptionId,
      String shiftName,
      Instant from,
      Instant to,
      boolean current,
      long days,
      BigDecimal revenue) {}

  public record SeatLedger(
      String seatId,
      String seatNumber,
      String roomName,
      int stintCount,
      int distinctMembers,
      long occupiedDays,
      BigDecimal totalRevenue,
      List<Stint> stints) {}

  public SeatLedger forSeat(String seatId) {
    List<AllocationPeriodView> onThisSeat = membership.allocationHistory(null, seatId);

    // A subscription can span more than one seat (a transfer), so to split its money fairly
    // we need every period it produced — not just the ones on this seat.
    Set<String> memberIds = new LinkedHashSet<>();
    onThisSeat.forEach(p -> memberIds.add(p.memberId()));
    Map<String, Long> daysPerSubscription = new HashMap<>();
    for (String memberId : memberIds) {
      for (AllocationPeriodView p : membership.allocationHistory(memberId, null)) {
        daysPerSubscription.merge(p.subscriptionId(), days(p), Long::sum);
      }
    }

    Set<String> subscriptionIds = new LinkedHashSet<>();
    onThisSeat.forEach(p -> subscriptionIds.add(p.subscriptionId()));
    Map<String, BigDecimal> netPerSubscription = billing.netBySubscription(subscriptionIds);

    List<Stint> stints = new ArrayList<>();
    BigDecimal total = BigDecimal.ZERO;
    long occupiedDays = 0;
    for (AllocationPeriodView p : onThisSeat) {
      long here = days(p);
      long across = daysPerSubscription.getOrDefault(p.subscriptionId(), here);
      BigDecimal net = netPerSubscription.getOrDefault(p.subscriptionId(), BigDecimal.ZERO);
      BigDecimal share =
          across > 0
              ? net.multiply(BigDecimal.valueOf(here))
                  .divide(BigDecimal.valueOf(across), 2, RoundingMode.HALF_UP)
              : net;
      occupiedDays += here;
      total = total.add(share);
      stints.add(
          new Stint(
              p.memberId(),
              p.memberName(),
              p.membershipId(),
              p.subscriptionId(),
              p.shiftName(),
              p.allocatedAt(),
              p.releasedAt(),
              p.current(),
              here,
              share));
    }

    AllocationPeriodView any = onThisSeat.isEmpty() ? null : onThisSeat.get(0);
    return new SeatLedger(
        seatId,
        any != null ? any.seatNumber() : null,
        any != null ? any.roomName() : null,
        stints.size(),
        (int) stints.stream().map(Stint::memberId).distinct().count(),
        occupiedDays,
        total,
        stints);
  }

  /** Whole days a stint lasted; an open stint counts up to now. */
  private static long days(AllocationPeriodView p) {
    if (p.allocatedAt() == null) {
      return 0;
    }
    Instant end = p.releasedAt() != null ? p.releasedAt() : Instant.now();
    return Math.max(0, Duration.between(p.allocatedAt(), end).toDays());
  }
}
