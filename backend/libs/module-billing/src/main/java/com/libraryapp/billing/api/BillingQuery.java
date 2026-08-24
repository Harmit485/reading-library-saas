package com.libraryapp.billing.api;

import java.math.BigDecimal;
import java.util.Map;

/** PUBLIC read API of billing — revenue/dues aggregates for the dashboard. */
public interface BillingQuery {

  BigDecimal revenue(String fromIso, String toIso);

  /** Revenue split by payment mode over the range. */
  Map<String, BigDecimal> paymentModeSplit(String fromIso, String toIso);

  /** Revenue per day (ISO date -> amount) over the range. */
  Map<String, BigDecimal> dailyRevenue(String fromIso, String toIso);

  BigDecimal totalOutstanding();

  /** A member's payment history (DPDP export). */
  java.util.List<PaymentView> paymentsByMember(String memberId);

  /**
   * Net collected (payments minus refunds) for each of the given subscriptions. Used to attribute
   * revenue to the seats a subscription actually occupied.
   */
  Map<String, BigDecimal> netBySubscription(java.util.Collection<String> subscriptionIds);
}
