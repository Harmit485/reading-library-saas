package com.libraryapp.membership.internal;

import java.util.Map;

/**
 * Member list row with a lifecycle category derived from the member's subscriptions and any open
 * waitlist entry (Member itself carries no status field — CURRENT/WAITING/PAST are computed, not
 * stored).
 */
public record MemberListItem(
    String id,
    String membershipId,
    String fullName,
    String primaryMobile,
    String photoKey,
    String idProofFileKey,
    String idProofNumberMasked,
    boolean idProofVerifiedPendingUpload,
    Map<String, Object> customFields,
    boolean erased,
    String category,
    String statusLabel,
    String planName,
    String subscriptionEndDate,
    String currentSeat) {
  public static final String CURRENT = "CURRENT";
  public static final String WAITING = "WAITING";
  public static final String PAST = "PAST";
}
