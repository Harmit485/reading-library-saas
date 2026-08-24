package com.libraryapp.membership.internal;

import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.events.payload.SeatAllocated;
import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.PlanView;
import com.libraryapp.library.api.RoomView;
import com.libraryapp.library.api.SeatView;
import com.libraryapp.library.api.ShiftView;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.lock.DistributedLock;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Seat allocation — the concurrency-critical core. Subscription lifecycle (pause/resume/transfer/
 * cancel/expiry) lives in {@link SubscriptionLifecycleService}.
 *
 * <p>Allocation safety is layered:
 *
 * <ol>
 *   <li>a Redis lock on the seat serialises the check-then-write;
 *   <li>gender policy and shift-overlap are enforced in this service;
 *   <li>the Mongo partial unique index is the durable backstop — if two racers slip past the
 *       checks, the second {@code save} throws and becomes a 409.
 * </ol>
 */
@Service
public class AllocationService {

  private final SeatAllocationRepository allocations;
  private final SubscriptionRepository subscriptions;
  private final MemberRepository members;
  private final LibraryQuery library;
  private final DistributedLock lock;
  private final DomainEventPublisher events;

  public AllocationService(
      SeatAllocationRepository allocations,
      SubscriptionRepository subscriptions,
      MemberRepository members,
      LibraryQuery library,
      DistributedLock lock,
      DomainEventPublisher events) {
    this.allocations = allocations;
    this.subscriptions = subscriptions;
    this.members = members;
    this.library = library;
    this.lock = lock;
    this.events = events;
  }

  public record SeatAvailability(
      String seatId, String seatNumber, int row, int col, String status) {}

  // --- allocation -----------------------------------------------------------

  public Subscription allocate(String memberId, String planId, String seatId, LocalDate startDate) {
    Member member =
        members.findById(memberId).orElseThrow(() -> ApiException.notFound("Member not found"));
    PlanView plan =
        library.plan(planId).orElseThrow(() -> ApiException.badRequest("Plan not found"));
    SeatView seat =
        library.seat(seatId).orElseThrow(() -> ApiException.badRequest("Seat not found"));
    if (!seat.roomId().equals(plan.roomId())) {
      throw ApiException.badRequest("Seat is not in the plan's room");
    }
    if (!SeatView.STATUS_ACTIVE.equals(seat.status())) {
      throw ApiException.badRequest("Seat is not available (" + seat.status() + ")");
    }
    RoomView room =
        library.room(plan.roomId()).orElseThrow(() -> ApiException.badRequest("Room not found"));
    ShiftView planShift =
        library.shift(plan.shiftId()).orElseThrow(() -> ApiException.badRequest("Shift not found"));

    enforceGender(room.genderPolicy(), stringField(member, "gender"));

    LocalDate start = startDate != null ? startDate : LocalDate.now();
    String tenant = TenantContext.require();
    String lockKey = "alloc:" + tenant + ":" + seatId;

    return lock.withLock(
        lockKey,
        Duration.ofSeconds(10),
        () -> {
          // Overlap: any ACTIVE allocation on this seat whose shift overlaps the plan's shift.
          for (SeatAllocation active :
              allocations.findByTenantIdAndSeatIdAndStatus(tenant, seatId, SeatAllocation.ACTIVE)) {
            ShiftView existing = library.shift(active.getShiftId()).orElse(null);
            if (existing != null && existing.overlaps(planShift)) {
              throw ApiException.conflict(
                  "Seat already allocated for an overlapping shift (" + existing.name() + ")");
            }
          }

          SeatAllocation allocation =
              new SeatAllocation(seatId, plan.shiftId(), plan.roomId(), memberId);
          try {
            allocation = allocations.save(allocation);
          } catch (DuplicateKeyException race) {
            throw ApiException.conflict("Seat was just taken for this shift");
          }

          Subscription subscription =
              subscriptions.save(buildSubscription(member, plan, seatId, start));
          allocation.setSubscriptionId(subscription.getId());
          allocations.save(allocation);

          events.publish(
              tenant, new SeatAllocated(memberId, seatId, plan.shiftId(), subscription.getId()));
          return subscription;
        });
  }

  public List<SeatAvailability> availability(String roomId, String shiftId) {
    String tenant = TenantContext.require();
    ShiftView requested =
        library.shift(shiftId).orElseThrow(() -> ApiException.badRequest("Shift not found"));

    Set<String> occupied = new HashSet<>();
    for (SeatAllocation active :
        allocations.findByTenantIdAndRoomIdAndStatus(tenant, roomId, SeatAllocation.ACTIVE)) {
      ShiftView s = library.shift(active.getShiftId()).orElse(null);
      if (s != null && s.overlaps(requested)) {
        occupied.add(active.getSeatId());
      }
    }

    return library.seatsInRoom(roomId).stream()
        .map(
            seat -> {
              String status;
              if (!SeatView.STATUS_ACTIVE.equals(seat.status())) {
                status = seat.status(); // MAINTENANCE / INACTIVE
              } else if (occupied.contains(seat.id())) {
                status = "OCCUPIED";
              } else {
                status = "AVAILABLE";
              }
              return new SeatAvailability(
                  seat.id(), seat.seatNumber(), seat.row(), seat.col(), status);
            })
        .toList();
  }

  /**
   * Per-seat occupancy for a whole room, including WHO occupies each seat (one entry per active
   * allocation/shift). Powers the room seat map: a seat is blocked when its status is not ACTIVE,
   * occupied when it has occupants, else free. Unlike {@link #availability}, this surfaces the
   * occupant's identity.
   */
  public record SeatOccupant(
      String memberId,
      String memberName,
      String shiftId,
      String shiftName,
      String subscriptionId,
      String planName,
      String endDate) {}

  public record SeatOccupancy(
      String seatId,
      String seatNumber,
      int row,
      int col,
      String seatStatus,
      List<SeatOccupant> occupants) {}

  public List<SeatOccupancy> occupancy(String roomId) {
    String tenant = TenantContext.require();

    Map<String, List<SeatAllocation>> bySeat = new HashMap<>();
    for (SeatAllocation active :
        allocations.findByTenantIdAndRoomIdAndStatus(tenant, roomId, SeatAllocation.ACTIVE)) {
      bySeat.computeIfAbsent(active.getSeatId(), k -> new ArrayList<>()).add(active);
    }

    return library.seatsInRoom(roomId).stream()
        .map(
            seat -> {
              List<SeatOccupant> occupants =
                  bySeat.getOrDefault(seat.id(), List.of()).stream()
                      .map(
                          a -> {
                            Member member = members.findById(a.getMemberId()).orElse(null);
                            ShiftView shift = library.shift(a.getShiftId()).orElse(null);
                            Subscription sub =
                                a.getSubscriptionId() == null
                                    ? null
                                    : subscriptions.findById(a.getSubscriptionId()).orElse(null);
                            return new SeatOccupant(
                                a.getMemberId(),
                                member == null ? "Unknown" : member.getFullName(),
                                a.getShiftId(),
                                shift == null ? null : shift.name(),
                                a.getSubscriptionId(),
                                sub == null ? null : sub.getPlanName(),
                                sub == null || sub.getEndDate() == null
                                    ? null
                                    : sub.getEndDate().toString());
                          })
                      .toList();
              return new SeatOccupancy(
                  seat.id(), seat.seatNumber(), seat.row(), seat.col(), seat.status(), occupants);
            })
        .toList();
  }

  // --- helpers --------------------------------------------------------------

  private Subscription buildSubscription(
      Member member, PlanView plan, String seatId, LocalDate start) {
    Subscription sub = new Subscription();
    sub.setMemberId(member.getId());
    sub.setPlanId(plan.id());
    sub.setSeatId(seatId);
    sub.setRoomId(plan.roomId());
    sub.setShiftId(plan.shiftId());
    sub.setStartDate(start);
    sub.setEndDate(start.plusDays(plan.durationDays()));
    sub.setPlanName(plan.name());
    sub.setAllocationMode(plan.allocationMode());
    sub.setDurationDays(plan.durationDays());
    sub.setPrice(plan.price());
    sub.setJoiningFee(plan.joiningFee());
    sub.setSecurityDeposit(plan.securityDeposit());
    sub.setSecurityDepositRefundable(plan.securityDepositRefundable());
    return sub;
  }

  private void enforceGender(String policy, String memberGender) {
    if (RoomView.GENDER_POLICY_LADIES.equals(policy) && !"FEMALE".equals(memberGender)) {
      throw ApiException.badRequest("This room is reserved for ladies");
    }
    if (RoomView.GENDER_POLICY_GENTS.equals(policy) && !"MALE".equals(memberGender)) {
      throw ApiException.badRequest("This room is reserved for gents");
    }
  }

  private String stringField(Member member, String key) {
    Object v = member.getCustomFields().get(key);
    return v == null ? null : v.toString();
  }
}
