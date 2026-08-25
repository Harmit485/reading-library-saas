package com.libraryapp.membership.api;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * PUBLIC read API of the membership module. Operations uses it to resolve a member (by id, mobile,
 * membership id, or name) and their active subscriptions at check-in — without touching membership
 * internals.
 */
public interface MembershipQuery {

  Optional<MemberView> memberById(String memberId);

  /** Fuzzy search by membership id, mobile, or name (for reception lookup). */
  List<MemberView> search(String query);

  List<ActiveSubscriptionView> activeSubscriptions(String memberId);

  /** All active subscriptions for the current tenant, for dues/billing. */
  List<SubscriptionBillingView> allActiveSubscriptions();

  /** Membership KPIs for the dashboard. */
  MembershipStats membershipStats();

  /** Active seat-allocation counts keyed by shiftId (for occupancy). */
  Map<String, Long> activeAllocationsByShift();

  /** Distinct seats currently held by an active allocation (public availability). */
  long occupiedSeatCount();

  /** Members who declared a target exam (success-gallery auto-suggest). */
  List<GalleryCandidate> galleryCandidates();

  /** Active subscriptions expiring within {@code days} (for reminders). */
  List<ExpiringSubscriptionView> expiringSubscriptions(int days);

  /**
   * Every tenant that has at least one subscription — a system-level, cross-tenant read for the
   * daily reminder sweep, which otherwise has no other way to enumerate tenants without reaching
   * into this module's storage directly.
   */
  List<String> tenantsWithSubscriptions();

  /**
   * DPDP data-subject export: the member's full record (profile, custom fields, all subscriptions)
   * as a self-contained bundle. Empty if unknown. The full ID number is NOT included — it stays
   * encrypted at rest.
   */
  Optional<Map<String, Object>> memberExport(String memberId);

  /**
   * Every subscription a member has ever held, with the money terms and dates billing needs to work
   * out what is still collectable or refundable.
   */
  List<SubscriptionLedgerView> subscriptionLedger(String memberId);

  /**
   * Seat occupancy history. Pass a {@code memberId} to ask "where has this member sat?", or a
   * {@code seatId} to ask "who has sat in this seat?". Exactly one should be non-null.
   */
  List<AllocationPeriodView> allocationHistory(String memberId, String seatId);
}
