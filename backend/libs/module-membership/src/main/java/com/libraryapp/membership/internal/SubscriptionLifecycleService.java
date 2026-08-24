package com.libraryapp.membership.internal;

import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.RoomView;
import com.libraryapp.library.api.SeatView;
import com.libraryapp.library.api.ShiftView;
import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.lock.DistributedLock;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Subscription lifecycle — cancel/pause/resume/transfer and the daily expiry sweep. Split out of
 * {@link AllocationService}, which owns seat-lock allocation itself; this service owns everything
 * that happens to a subscription once it exists.
 */
@Service
public class SubscriptionLifecycleService {

  private final SubscriptionRepository subscriptions;
  private final SeatAllocationRepository allocations;
  private final LibraryQuery library;
  private final DistributedLock lock;
  private final WaitlistService waitlist;
  private final AuditService audit;
  private final int maxPauseDays;

  public SubscriptionLifecycleService(
      SubscriptionRepository subscriptions,
      SeatAllocationRepository allocations,
      LibraryQuery library,
      DistributedLock lock,
      WaitlistService waitlist,
      AuditService audit,
      @Value("${app.subscription.max-pause-days:30}") int maxPauseDays) {
    this.subscriptions = subscriptions;
    this.allocations = allocations;
    this.library = library;
    this.lock = lock;
    this.waitlist = waitlist;
    this.audit = audit;
    this.maxPauseDays = maxPauseDays;
  }

  public List<Subscription> list(String memberId) {
    String tenant = TenantContext.require();
    List<Subscription> subs =
        memberId != null
            ? subscriptions.findByTenantIdAndMemberId(tenant, memberId)
            : subscriptions.findByTenantId(tenant);
    // Resolve friendly seat/room labels from the library module (cache room names within the call).
    Map<String, String> roomNameCache = new java.util.HashMap<>();
    for (Subscription s : subs) {
      label(s, roomNameCache);
    }
    return subs;
  }

  /**
   * Fill in the transient "Hall A" / "12" labels the UI shows. Every endpoint that hands a
   * Subscription back should call this, otherwise the client gets nulls where the list gives names.
   */
  private Subscription label(Subscription s, Map<String, String> roomNameCache) {
    if (s.getSeatId() != null) {
      library.seat(s.getSeatId()).ifPresent(seat -> s.setSeatNumber(seat.seatNumber()));
    }
    if (s.getRoomId() != null) {
      s.setRoomName(
          roomNameCache.computeIfAbsent(
              s.getRoomId(), rid -> library.room(rid).map(RoomView::name).orElse(null)));
    }
    return s;
  }

  private Subscription label(Subscription s) {
    return label(s, new java.util.HashMap<>());
  }

  public BigDecimal cancel(String subscriptionId) {
    Subscription sub = getActiveOrPaused(subscriptionId);
    String priorStatus = sub.getStatus();
    BigDecimal refund = proratedRefund(sub);
    sub.setStatus(Subscription.CANCELLED);
    sub.setCancelledOn(LocalDate.now());
    sub.setRefundAmount(refund);
    subscriptions.save(sub);
    releaseAllocation(subscriptionId);
    waitlist.promoteNext(sub.getRoomId(), sub.getShiftId());
    audit.record(
        AuditActions.SUBSCRIPTION_CANCELLED,
        "Subscription",
        subscriptionId,
        Map.of("status", priorStatus, "seatId", String.valueOf(sub.getSeatId())),
        Map.of("status", Subscription.CANCELLED, "refundAmount", refund.toPlainString()),
        "Cancelled subscription " + subscriptionId + " (refund ₹" + refund.toPlainString() + ")");
    return refund;
  }

  public Subscription pause(String subscriptionId) {
    Subscription sub = get(subscriptionId);
    if (!Subscription.ACTIVE.equals(sub.getStatus())) {
      throw ApiException.badRequest("Only an active subscription can be paused");
    }
    sub.setStatus(Subscription.PAUSED);
    sub.setPausedOn(LocalDate.now());
    return label(subscriptions.save(sub));
  }

  public Subscription resume(String subscriptionId) {
    Subscription sub = get(subscriptionId);
    if (!Subscription.PAUSED.equals(sub.getStatus())) {
      throw ApiException.badRequest("Only a paused subscription can be resumed");
    }
    long paused = ChronoUnit.DAYS.between(sub.getPausedOn(), LocalDate.now());
    long allowed = Math.max(0, Math.min(paused, maxPauseDays - sub.getPausedDays()));
    sub.setEndDate(sub.getEndDate().plusDays(allowed)); // pause extends the term
    sub.setPausedDays(sub.getPausedDays() + (int) allowed);
    sub.setPausedOn(null);
    sub.setStatus(Subscription.ACTIVE);
    return label(subscriptions.save(sub));
  }

  public Subscription transfer(String subscriptionId, String newSeatId) {
    Subscription sub = get(subscriptionId);
    if (!Subscription.ACTIVE.equals(sub.getStatus())) {
      throw ApiException.badRequest("Only an active subscription can be transferred");
    }
    SeatView newSeat =
        library.seat(newSeatId).orElseThrow(() -> ApiException.badRequest("Seat not found"));
    if (!newSeat.roomId().equals(sub.getRoomId())) {
      throw ApiException.badRequest("Transfer must stay within the same room");
    }
    ShiftView shift =
        library
            .shift(sub.getShiftId())
            .orElseThrow(() -> ApiException.badRequest("Shift not found"));

    String tenant = TenantContext.require();
    SeatAllocation allocation =
        allocations
            .findByTenantIdAndSubscriptionId(tenant, subscriptionId)
            .orElseThrow(() -> ApiException.badRequest("Allocation not found"));

    return lock.withLock(
        "alloc:" + tenant + ":" + newSeatId,
        Duration.ofSeconds(10),
        () -> {
          for (SeatAllocation active :
              allocations.findByTenantIdAndSeatIdAndStatus(
                  tenant, newSeatId, SeatAllocation.ACTIVE)) {
            ShiftView existing = library.shift(active.getShiftId()).orElse(null);
            if (existing != null && existing.overlaps(shift)) {
              throw ApiException.conflict("Target seat is taken for an overlapping shift");
            }
          }
          // Close the current stint and open a new one rather than editing the seat
          // in place — seat_allocations is the occupancy ledger that "who sat here,
          // and when" is read from, and an in-place edit would rewrite history.
          allocation.setStatus(SeatAllocation.RELEASED);
          allocation.setReleasedAt(Instant.now());
          allocations.save(allocation);

          SeatAllocation moved =
              new SeatAllocation(newSeatId, sub.getShiftId(), sub.getRoomId(), sub.getMemberId());
          moved.setSubscriptionId(subscriptionId);
          try {
            allocations.save(moved);
          } catch (DuplicateKeyException race) {
            // Someone claimed the target first — put the member back where they were.
            allocation.setStatus(SeatAllocation.ACTIVE);
            allocation.setReleasedAt(null);
            allocations.save(allocation);
            throw ApiException.conflict("Target seat was just taken");
          }
          sub.setSeatId(newSeatId);
          return label(subscriptions.save(sub));
        });
  }

  /**
   * Flip ACTIVE subscriptions whose endDate has passed to EXPIRED, release their seat allocation,
   * and promote the waitlist for the freed capacity. Idempotent; run daily by {@link
   * SubscriptionExpirySweeper}. Paused subscriptions are skipped — resume extends their endDate.
   */
  public int expireOverdue() {
    String tenant = TenantContext.require();
    LocalDate today = LocalDate.now();
    int expired = 0;
    for (Subscription sub : subscriptions.findByTenantIdAndStatus(tenant, Subscription.ACTIVE)) {
      if (sub.getEndDate() == null || !sub.getEndDate().isBefore(today)) {
        continue;
      }
      sub.setStatus(Subscription.EXPIRED);
      subscriptions.save(sub);
      releaseAllocation(sub.getId());
      waitlist.promoteNext(sub.getRoomId(), sub.getShiftId());
      audit.record(
          AuditActions.SUBSCRIPTION_EXPIRED,
          "Subscription",
          sub.getId(),
          Map.of("status", Subscription.ACTIVE, "seatId", String.valueOf(sub.getSeatId())),
          Map.of("status", Subscription.EXPIRED, "endDate", String.valueOf(sub.getEndDate())),
          "Subscription " + sub.getId() + " expired (ended " + sub.getEndDate() + ")");
      expired++;
    }
    return expired;
  }

  // --- helpers --------------------------------------------------------------

  private void releaseAllocation(String subscriptionId) {
    allocations
        .findByTenantIdAndSubscriptionId(TenantContext.require(), subscriptionId)
        .ifPresent(
            a -> {
              a.setStatus(SeatAllocation.RELEASED);
              a.setReleasedAt(Instant.now());
              allocations.save(a);
            });
  }

  /** Unused time refunded pro-rata plus the security deposit (if refundable). */
  private BigDecimal proratedRefund(Subscription sub) {
    // For a future-dated subscription nothing has been consumed yet, so count
    // from its start; clamp to the plan duration so the refund can never
    // exceed the price paid.
    LocalDate now = LocalDate.now();
    LocalDate effectiveFrom =
        sub.getStartDate() != null && sub.getStartDate().isAfter(now) ? sub.getStartDate() : now;
    long remaining = Math.max(0, ChronoUnit.DAYS.between(effectiveFrom, sub.getEndDate()));
    remaining = Math.min(remaining, sub.getDurationDays());
    BigDecimal proRated = BigDecimal.ZERO;
    if (sub.getDurationDays() > 0) {
      proRated =
          sub.getPrice()
              .multiply(BigDecimal.valueOf(remaining))
              .divide(BigDecimal.valueOf(sub.getDurationDays()), 2, RoundingMode.HALF_UP);
    }
    BigDecimal deposit =
        sub.isSecurityDepositRefundable() ? sub.getSecurityDeposit() : BigDecimal.ZERO;
    return proRated.add(deposit);
  }

  private Subscription get(String subscriptionId) {
    return subscriptions
        .findById(subscriptionId)
        .orElseThrow(() -> ApiException.notFound("Subscription not found"));
  }

  private Subscription getActiveOrPaused(String subscriptionId) {
    Subscription sub = get(subscriptionId);
    if (Subscription.CANCELLED.equals(sub.getStatus())
        || Subscription.EXPIRED.equals(sub.getStatus())) {
      throw ApiException.badRequest(
          "Subscription is already " + sub.getStatus().toLowerCase(Locale.ROOT));
    }
    return sub;
  }
}
