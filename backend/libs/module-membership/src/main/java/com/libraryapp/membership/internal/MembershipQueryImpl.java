package com.libraryapp.membership.internal;

import com.libraryapp.membership.api.ActiveSubscriptionView;
import com.libraryapp.membership.api.ExpiringSubscriptionView;
import com.libraryapp.membership.api.GalleryCandidate;
import com.libraryapp.membership.api.MemberView;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.membership.api.MembershipStats;
import com.libraryapp.membership.api.SubscriptionBillingView;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Implements the membership public API over the internal repositories, mapping to view records so
 * other modules never see membership entities.
 */
@Service
public class MembershipQueryImpl implements MembershipQuery {

  private final MemberRepository members;
  private final SubscriptionRepository subscriptions;
  private final SeatAllocationRepository allocations;
  private final WaitlistRepository waitlist;
  private final com.libraryapp.library.api.LibraryQuery library;
  private final MongoTemplate mongoTemplate;

  public MembershipQueryImpl(
      MemberRepository members,
      SubscriptionRepository subscriptions,
      SeatAllocationRepository allocations,
      WaitlistRepository waitlist,
      MongoTemplate mongoTemplate,
      com.libraryapp.library.api.LibraryQuery library) {
    this.members = members;
    this.subscriptions = subscriptions;
    this.allocations = allocations;
    this.waitlist = waitlist;
    this.mongoTemplate = mongoTemplate;
    this.library = library;
  }

  @Override
  public List<String> tenantsWithSubscriptions() {
    return mongoTemplate.findDistinct(new Query(), "tenantId", Subscription.class, String.class);
  }

  @Override
  public Optional<MemberView> memberById(String memberId) {
    return members.findById(memberId).map(this::toView);
  }

  @Override
  public List<MemberView> search(String query) {
    String tenant = TenantContext.require();
    if (!StringUtils.hasText(query)) {
      return List.of();
    }
    String q = query.trim();
    // Merge exact membership-id / mobile matches with name-contains, deduped by id.
    Map<String, MemberView> byId = new LinkedHashMap<>();
    members.findByTenantIdAndMembershipId(tenant, q).ifPresent(m -> byId.put(m.getId(), toView(m)));
    members.findByTenantIdAndPrimaryMobile(tenant, q).forEach(m -> byId.put(m.getId(), toView(m)));
    members
        .findByTenantIdAndFullNameContainingIgnoreCase(tenant, q)
        .forEach(m -> byId.put(m.getId(), toView(m)));
    return List.copyOf(byId.values());
  }

  @Override
  public List<ActiveSubscriptionView> activeSubscriptions(String memberId) {
    return subscriptions.findByTenantIdAndMemberId(TenantContext.require(), memberId).stream()
        .filter(s -> Subscription.ACTIVE.equals(s.getStatus()))
        .map(
            s ->
                new ActiveSubscriptionView(
                    s.getId(),
                    s.getMemberId(),
                    s.getRoomId(),
                    s.getSeatId(),
                    s.getShiftId(),
                    s.getAllocationMode()))
        .toList();
  }

  @Override
  public List<SubscriptionBillingView> allActiveSubscriptions() {
    String tenant = TenantContext.require();
    return subscriptions.findByTenantId(tenant).stream()
        .filter(s -> Subscription.ACTIVE.equals(s.getStatus()))
        .map(
            s -> {
              String name = members.findById(s.getMemberId()).map(Member::getFullName).orElse("");
              return new SubscriptionBillingView(
                  s.getId(),
                  s.getMemberId(),
                  name,
                  s.getPrice(),
                  s.getJoiningFee(),
                  s.getSecurityDeposit(),
                  s.getStartDate());
            })
        .toList();
  }

  @Override
  public MembershipStats membershipStats() {
    String tenant = TenantContext.require();
    LocalDate today = LocalDate.now();
    YearMonth thisMonth = YearMonth.from(today);

    List<Subscription> active =
        subscriptions.findByTenantId(tenant).stream()
            .filter(s -> Subscription.ACTIVE.equals(s.getStatus()))
            .toList();
    long activeMembers = active.stream().map(Subscription::getMemberId).distinct().count();
    long expiring7 = active.stream().filter(s -> expiresWithin(s, today, 7)).count();
    long expiring30 = active.stream().filter(s -> expiresWithin(s, today, 30)).count();

    long newThisMonth =
        members.findAll().stream()
            .filter(
                m ->
                    m.getCreatedAt() != null
                        && YearMonth.from(
                                m.getCreatedAt().atZone(ZoneId.systemDefault()).toLocalDate())
                            .equals(thisMonth))
            .count();

    long waitlistCount = waitlist.countByTenantIdAndStatus(tenant, WaitlistEntry.WAITING);
    return new MembershipStats(
        activeMembers, active.size(), newThisMonth, expiring7, expiring30, waitlistCount);
  }

  @Override
  public Map<String, Long> activeAllocationsByShift() {
    return allocations
        .findByTenantIdAndStatus(TenantContext.require(), SeatAllocation.ACTIVE)
        .stream()
        .collect(Collectors.groupingBy(SeatAllocation::getShiftId, Collectors.counting()));
  }

  @Override
  public long occupiedSeatCount() {
    return allocations
        .findByTenantIdAndStatus(TenantContext.require(), SeatAllocation.ACTIVE)
        .stream()
        .map(SeatAllocation::getSeatId)
        .distinct()
        .count();
  }

  @Override
  public List<GalleryCandidate> galleryCandidates() {
    return members.findAll().stream()
        .filter(
            m -> {
              Object exam = m.getCustomFields().get("targetExam");
              return exam != null && !exam.toString().isBlank();
            })
        .map(
            m ->
                new GalleryCandidate(
                    m.getId(), m.getFullName(), m.getCustomFields().get("targetExam").toString()))
        .toList();
  }

  @Override
  public List<ExpiringSubscriptionView> expiringSubscriptions(int days) {
    String tenant = TenantContext.require();
    LocalDate today = LocalDate.now();
    return subscriptions.findByTenantId(tenant).stream()
        .filter(s -> Subscription.ACTIVE.equals(s.getStatus()))
        .filter(s -> expiresWithin(s, today, days))
        .map(
            s -> {
              Member m = members.findById(s.getMemberId()).orElse(null);
              String name = m != null ? m.getFullName() : "";
              String mobile = m != null ? m.getPrimaryMobile() : null;
              int daysLeft = (int) ChronoUnit.DAYS.between(today, s.getEndDate());
              return new ExpiringSubscriptionView(
                  s.getMemberId(),
                  name,
                  mobile,
                  s.getPlanName(),
                  s.getEndDate().toString(),
                  daysLeft);
            })
        .toList();
  }

  @Override
  public Optional<Map<String, Object>> memberExport(String memberId) {
    return members
        .findById(memberId)
        .map(
            m -> {
              Map<String, Object> bundle = new LinkedHashMap<>();
              bundle.put("membershipId", m.getMembershipId());
              bundle.put("fullName", m.getFullName());
              bundle.put("primaryMobile", m.getPrimaryMobile());
              bundle.put("customFields", m.getCustomFields());
              bundle.put("idProofNumberMasked", m.getIdProofNumberMasked());
              bundle.put("registeredAt", m.getCreatedAt());
              bundle.put("erased", m.isErased());
              bundle.put(
                  "subscriptions",
                  subscriptions
                      .findByTenantIdAndMemberId(TenantContext.require(), memberId)
                      .stream()
                      .map(
                          s ->
                              Map.of(
                                  "planName", String.valueOf(s.getPlanName()),
                                  "status", s.getStatus(),
                                  "startDate", String.valueOf(s.getStartDate()),
                                  "endDate", String.valueOf(s.getEndDate()),
                                  "price", String.valueOf(s.getPrice()),
                                  "refundAmount", String.valueOf(s.getRefundAmount())))
                      .toList());
              return bundle;
            });
  }

  private boolean expiresWithin(Subscription s, LocalDate today, int days) {
    return s.getEndDate() != null
        && !s.getEndDate().isBefore(today)
        && !s.getEndDate().isAfter(today.plusDays(days));
  }

  @Override
  public List<com.libraryapp.membership.api.SubscriptionLedgerView> subscriptionLedger(
      String memberId) {
    String tenant = TenantContext.require();
    List<Subscription> subs =
        memberId != null
            ? subscriptions.findByTenantIdAndMemberId(tenant, memberId)
            : subscriptions.findByTenantId(tenant);
    return subs.stream()
        .sorted(
            java.util.Comparator.comparing(
                Subscription::getStartDate,
                java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
        .map(
            s ->
                new com.libraryapp.membership.api.SubscriptionLedgerView(
                    s.getId(),
                    s.getMemberId(),
                    s.getPlanName(),
                    s.getStatus(),
                    s.getStartDate(),
                    s.getEndDate(),
                    s.getDurationDays(),
                    s.getPrice(),
                    s.getJoiningFee(),
                    s.getSecurityDeposit(),
                    s.isSecurityDepositRefundable(),
                    cancelledOn(s)))
        .toList();
  }

  /**
   * When a subscription stopped being usable. Newer cancellations record the date directly; for
   * rows written before that field existed we fall back to when they were last touched, which is
   * the cancellation for a CANCELLED subscription.
   */
  private java.time.LocalDate cancelledOn(Subscription s) {
    if (!Subscription.CANCELLED.equals(s.getStatus())) {
      return null;
    }
    if (s.getCancelledOn() != null) {
      return s.getCancelledOn();
    }
    return s.getUpdatedAt() == null
        ? null
        : s.getUpdatedAt().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
  }

  @Override
  public List<com.libraryapp.membership.api.AllocationPeriodView> allocationHistory(
      String memberId, String seatId) {
    String tenant = TenantContext.require();
    List<SeatAllocation> rows =
        memberId != null
            ? allocations.findByTenantIdAndMemberId(tenant, memberId)
            : seatId != null ? allocations.findByTenantIdAndSeatId(tenant, seatId) : List.of();

    Map<String, Member> memberCache = new LinkedHashMap<>();
    return rows.stream()
        .sorted(
            java.util.Comparator.comparing(
                    SeatAllocation::getCreatedAt,
                    java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder()))
                .reversed())
        .map(
            a -> {
              Member m =
                  memberCache.computeIfAbsent(
                      a.getMemberId(), id -> members.findById(id).orElse(null));
              boolean current = SeatAllocation.ACTIVE.equals(a.getStatus());
              // A released stint must have an end. Rows written before releasedAt was
              // populated fall back to when they were last touched, which is the release.
              java.time.Instant releasedAt =
                  current ? null : a.getReleasedAt() != null ? a.getReleasedAt() : a.getUpdatedAt();
              return new com.libraryapp.membership.api.AllocationPeriodView(
                  a.getId(),
                  a.getSubscriptionId(),
                  a.getMemberId(),
                  m != null ? m.getFullName() : null,
                  m != null ? m.getMembershipId() : null,
                  a.getSeatId(),
                  library.seat(a.getSeatId()).map(sv -> sv.seatNumber()).orElse(null),
                  a.getRoomId(),
                  library.room(a.getRoomId()).map(rv -> rv.name()).orElse(null),
                  a.getShiftId(),
                  library.shift(a.getShiftId()).map(sv -> sv.name()).orElse(null),
                  a.getCreatedAt(),
                  releasedAt,
                  current);
            })
        .toList();
  }

  private MemberView toView(Member m) {
    return new MemberView(m.getId(), m.getMembershipId(), m.getFullName(), m.getPrimaryMobile());
  }
}
