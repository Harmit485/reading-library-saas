package com.libraryapp.core.ledger;

import com.libraryapp.membership.api.AllocationPeriodView;
import com.libraryapp.membership.api.MembershipQuery;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * Occupancy history, read from either end: a member's seats over time, or a seat's occupants over
 * time (with what each stint earned).
 */
@RestController
public class LedgerController {

  private final MembershipQuery membership;
  private final SeatLedgerService seatLedger;

  public LedgerController(MembershipQuery membership, SeatLedgerService seatLedger) {
    this.membership = membership;
    this.seatLedger = seatLedger;
  }

  /** Where this member has sat, newest first. */
  @GetMapping("/api/members/{memberId}/seat-history")
  public List<AllocationPeriodView> memberSeatHistory(@PathVariable String memberId) {
    return membership.allocationHistory(memberId, null);
  }

  /** Who has sat in this seat, and what it has earned. */
  @GetMapping("/api/seats/{seatId}/ledger")
  public SeatLedgerService.SeatLedger seatLedger(@PathVariable String seatId) {
    return seatLedger.forSeat(seatId);
  }
}
