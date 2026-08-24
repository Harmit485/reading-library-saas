package com.libraryapp.membership.api;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Everything billing needs to work out what a subscription is worth: the money terms agreed when it
 * was sold, plus the dates and status that decide how much of it has actually been consumed.
 *
 * <p>Deliberately richer than {@link SubscriptionBillingView} (which only feeds dues aging) — this
 * one drives the member account ledger, where "how much may we still collect / must we refund" is
 * computed.
 */
public record SubscriptionLedgerView(
    String subscriptionId,
    String memberId,
    String planName,
    String status,
    LocalDate startDate,
    LocalDate endDate,
    int durationDays,
    BigDecimal price,
    BigDecimal joiningFee,
    BigDecimal securityDeposit,
    boolean securityDepositRefundable,
    /** Date the subscription actually stopped being usable, or null while it still runs. */
    LocalDate cancelledOn) {}
