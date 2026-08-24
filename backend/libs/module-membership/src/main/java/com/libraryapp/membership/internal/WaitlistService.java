package com.libraryapp.membership.internal;

import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.events.payload.WaitlistSeatAvailable;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Per-(room, shift) waitlist. When a seat is released the head of the queue is promoted and
 * notified with a claim deadline (tenant-configured, default 24h).
 */
@Service
public class WaitlistService {

  private final WaitlistRepository waitlist;
  private final DomainEventPublisher events;
  private final long claimWindowHours;

  public WaitlistService(
      WaitlistRepository waitlist,
      DomainEventPublisher events,
      @Value("${app.waitlist.claim-window-hours:24}") long claimWindowHours) {
    this.waitlist = waitlist;
    this.events = events;
    this.claimWindowHours = claimWindowHours;
  }

  public WaitlistEntry enqueue(String memberId, String roomId, String shiftId) {
    return waitlist.save(new WaitlistEntry(roomId, shiftId, memberId));
  }

  public List<WaitlistEntry> waiting(String roomId, String shiftId) {
    return waitlist.findByTenantIdAndRoomIdAndShiftIdAndStatusOrderByCreatedAtAsc(
        TenantContext.require(), roomId, shiftId, WaitlistEntry.WAITING);
  }

  /** Promote the next waiting member (if any) when a seat frees up. */
  public Optional<WaitlistEntry> promoteNext(String roomId, String shiftId) {
    List<WaitlistEntry> queue = waiting(roomId, shiftId);
    if (queue.isEmpty()) {
      return Optional.empty();
    }
    WaitlistEntry head = queue.get(0);
    Instant deadline = Instant.now().plus(claimWindowHours, ChronoUnit.HOURS);
    head.setStatus(WaitlistEntry.NOTIFIED);
    head.setNotifiedAt(Instant.now());
    head.setClaimDeadline(deadline);
    WaitlistEntry saved = waitlist.save(head);

    events.publish(
        TenantContext.require(),
        new WaitlistSeatAvailable(saved.getMemberId(), roomId, shiftId, deadline.toString()));
    return Optional.of(saved);
  }
}
