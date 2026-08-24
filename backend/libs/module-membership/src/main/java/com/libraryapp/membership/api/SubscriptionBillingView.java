package com.libraryapp.membership.api;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Billing-facing projection of an active subscription (for dues aging).
 *
 * <p>Carries the one-off charges as well as the plan price: a member who has not yet settled their
 * joining fee or security deposit still owes that money, and leaving it out understated the dues
 * report against the amount the desk actually collects.
 */
public record SubscriptionBillingView(
    String subscriptionId,
    String memberId,
    String memberName,
    BigDecimal price,
    BigDecimal joiningFee,
    BigDecimal securityDeposit,
    LocalDate startDate) {

  /** Everything chargeable on this subscription. */
  public BigDecimal totalChargeable() {
    return nz(price).add(nz(joiningFee)).add(nz(securityDeposit));
  }

  private static BigDecimal nz(BigDecimal b) {
    return b == null ? BigDecimal.ZERO : b;
  }
}
