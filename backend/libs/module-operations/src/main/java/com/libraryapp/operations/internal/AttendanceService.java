package com.libraryapp.operations.internal;

import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.RoomView;
import com.libraryapp.library.api.SeatView;
import com.libraryapp.membership.api.ActiveSubscriptionView;
import com.libraryapp.membership.api.MemberView;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.lock.DistributedLock;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

// date-only fields are stored as ISO strings; see Attendance.date

/**
 * Check-in / check-out and attendance reporting. Members check in against their active
 * subscription; floating rooms enforce capacity (checked-in count &lt; active seats).
 * Reports/calendar read the {@code date}-stamped sessions.
 */
@Service
public class AttendanceService {

  private final AttendanceRepository attendance;
  private final MembershipQuery membership;
  private final LibraryQuery library;
  private final DistributedLock lock;
  private final MongoTemplate mongoTemplate;

  public AttendanceService(
      AttendanceRepository attendance,
      MembershipQuery membership,
      LibraryQuery library,
      DistributedLock lock,
      MongoTemplate mongoTemplate) {
    this.attendance = attendance;
    this.membership = membership;
    this.library = library;
    this.lock = lock;
    this.mongoTemplate = mongoTemplate;
  }

  public record CheckInCandidate(
      String memberId,
      String membershipId,
      String fullName,
      String primaryMobile,
      boolean checkedIn) {}

  public record DailyCount(String date, long checkIns) {}

  // --- check-in / out -------------------------------------------------------

  public Attendance checkIn(String memberId, String source) {
    String tenant = TenantContext.require();
    MemberView member =
        membership
            .memberById(memberId)
            .orElseThrow(() -> ApiException.notFound("Member not found"));

    List<ActiveSubscriptionView> active = membership.activeSubscriptions(memberId);
    if (active.isEmpty()) {
      throw ApiException.badRequest("Member has no active subscription");
    }
    if (attendance
        .findByTenantIdAndMemberIdAndStatus(tenant, memberId, Attendance.CHECKED_IN)
        .isPresent()) {
      throw ApiException.conflict("Member is already checked in");
    }

    // Deterministic tiebreak if a member somehow holds more than one active subscription: the
    // most recently created one (subscriptionId, a Mongo ObjectId, sorts chronologically).
    ActiveSubscriptionView sub =
        active.stream().max(Comparator.comparing(ActiveSubscriptionView::subscriptionId)).get();

    if (!RoomView.ALLOCATION_MODE_FLOATING.equals(sub.allocationMode())) {
      return checkInAndSave(member, sub, source);
    }

    // Floating rooms enforce capacity by count, not a per-seat lock — serialise the
    // check-then-insert per room so two concurrent check-ins can't both slip past a full room.
    String lockKey = "attendance:" + tenant + ":" + sub.roomId();
    return lock.withLock(
        lockKey,
        Duration.ofSeconds(10),
        () -> {
          long capacity =
              library.seatsInRoom(sub.roomId()).stream()
                  .filter(s -> SeatView.STATUS_ACTIVE.equals(s.status()))
                  .count();
          long present =
              attendance
                  .findByTenantIdAndRoomIdAndStatus(tenant, sub.roomId(), Attendance.CHECKED_IN)
                  .size();
          if (present >= capacity) {
            throw ApiException.conflict("Room is full (" + present + "/" + capacity + ")");
          }
          return checkInAndSave(member, sub, source);
        });
  }

  private Attendance checkInAndSave(MemberView member, ActiveSubscriptionView sub, String source) {
    Attendance a = new Attendance();
    a.setMemberId(member.id());
    a.setMembershipId(member.membershipId());
    a.setFullName(member.fullName());
    a.setRoomId(sub.roomId());
    a.setSeatId(sub.seatId());
    a.setShiftId(sub.shiftId());
    a.setAllocationMode(sub.allocationMode());
    a.setCheckInAt(Instant.now());
    a.setDate(LocalDate.now().toString());
    a.setStatus(Attendance.CHECKED_IN);
    a.setSource(source == null || source.isBlank() ? "MANUAL" : source);
    return attendance.save(a);
  }

  public Attendance checkOut(String memberId) {
    Attendance open =
        attendance
            .findByTenantIdAndMemberIdAndStatus(
                TenantContext.require(), memberId, Attendance.CHECKED_IN)
            .orElseThrow(() -> ApiException.badRequest("Member is not checked in"));
    open.setCheckOutAt(Instant.now());
    open.setStatus(Attendance.CHECKED_OUT);
    return attendance.save(open);
  }

  // --- reception / queries --------------------------------------------------

  public List<CheckInCandidate> search(String query) {
    String tenant = TenantContext.require();
    Set<String> checkedIn =
        attendance.findByTenantIdAndStatus(tenant, Attendance.CHECKED_IN).stream()
            .map(Attendance::getMemberId)
            .collect(Collectors.toSet());
    return membership.search(query).stream()
        .map(
            m ->
                new CheckInCandidate(
                    m.id(),
                    m.membershipId(),
                    m.fullName(),
                    m.primaryMobile(),
                    checkedIn.contains(m.id())))
        .toList();
  }

  public List<Attendance> live() {
    return attendance.findByTenantIdAndStatus(TenantContext.require(), Attendance.CHECKED_IN);
  }

  public List<Attendance> calendar(String memberId, LocalDate from, LocalDate to) {
    return attendance.findMemberInRange(
        TenantContext.require(), memberId, from.toString(), to.toString());
  }

  public List<DailyCount> report(LocalDate from, LocalDate to) {
    TreeMap<String, Long> perDay = new TreeMap<>();
    for (Attendance a :
        attendance.findInRange(TenantContext.require(), from.toString(), to.toString())) {
      perDay.merge(a.getDate(), 1L, Long::sum);
    }
    return perDay.entrySet().stream().map(e -> new DailyCount(e.getKey(), e.getValue())).toList();
  }

  /** Force-close all open sessions for this tenant (end-of-day). */
  public int closeOpen() {
    Query query =
        Query.query(
            Criteria.where("tenantId")
                .is(TenantContext.require())
                .and("status")
                .is(Attendance.CHECKED_IN));
    Update update =
        new Update().set("status", Attendance.AUTO_CHECKED_OUT).set("checkOutAt", Instant.now());
    return (int) mongoTemplate.updateMulti(query, update, Attendance.class).getModifiedCount();
  }
}
