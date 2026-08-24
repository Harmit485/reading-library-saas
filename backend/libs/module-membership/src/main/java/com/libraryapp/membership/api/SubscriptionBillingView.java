package com.libraryapp.membership.api;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Billing-facing projection of an active subscription (for dues aging). */
public record SubscriptionBillingView(
    String subscriptionId,
    String memberId,
    String memberName,
    BigDecimal price,
    LocalDate startDate) {}
