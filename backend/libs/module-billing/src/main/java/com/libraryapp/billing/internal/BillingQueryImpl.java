package com.libraryapp.billing.internal;

import com.libraryapp.billing.api.BillingQuery;
import com.libraryapp.billing.api.PaymentView;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;

/**
 * Billing aggregates for the dashboard. Volumes are small for the MVP, so sums are computed
 * in-memory over the (indexed, range-filtered) result set; these become Mongo aggregation pipelines
 * if a tenant's payment volume grows.
 */
@Service
public class BillingQueryImpl implements BillingQuery {

  private final PaymentRepository payments;
  private final PaymentService paymentService;

  public BillingQueryImpl(PaymentRepository payments, PaymentService paymentService) {
    this.payments = payments;
    this.paymentService = paymentService;
  }

  @Override
  public Map<String, BigDecimal> netBySubscription(java.util.Collection<String> subscriptionIds) {
    if (subscriptionIds == null || subscriptionIds.isEmpty()) {
      return Map.of();
    }
    java.util.Set<String> wanted = new java.util.HashSet<>(subscriptionIds);
    Map<String, BigDecimal> net = new LinkedHashMap<>();
    for (String id : wanted) {
      net.put(id, BigDecimal.ZERO);
    }
    for (Payment p : payments.findByTenantId(TenantContext.require())) {
      if (p.getSubscriptionId() == null || !wanted.contains(p.getSubscriptionId())) {
        continue;
      }
      BigDecimal delta =
          Payment.REFUND.equals(p.getType()) ? p.getAmount().negate() : p.getAmount();
      net.merge(p.getSubscriptionId(), delta, BigDecimal::add);
    }
    return net;
  }

  @Override
  public List<PaymentView> paymentsByMember(String memberId) {
    return payments.findByTenantIdAndMemberId(TenantContext.require(), memberId).stream()
        .map(
            p ->
                new PaymentView(
                    p.getReceiptNumber(),
                    p.getAmount(),
                    p.getMode(),
                    p.getType(),
                    p.getRecordedFor()))
        .toList();
  }

  /** Net revenue: receipts minus refunds — consistent with the GST report. */
  @Override
  public BigDecimal revenue(String fromIso, String toIso) {
    BigDecimal gross =
        receipts(fromIso, toIso).stream()
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal refunded =
        refunds(fromIso, toIso).stream()
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    return gross.subtract(refunded);
  }

  @Override
  public Map<String, BigDecimal> paymentModeSplit(String fromIso, String toIso) {
    Map<String, BigDecimal> split = new LinkedHashMap<>();
    for (Payment p : receipts(fromIso, toIso)) {
      split.merge(p.getMode() == null ? "CASH" : p.getMode(), p.getAmount(), BigDecimal::add);
    }
    return split;
  }

  @Override
  public Map<String, BigDecimal> dailyRevenue(String fromIso, String toIso) {
    Map<String, BigDecimal> perDay = new TreeMap<>();
    for (Payment p : receipts(fromIso, toIso)) {
      perDay.merge(p.getRecordedFor(), p.getAmount(), BigDecimal::add);
    }
    for (Payment r : refunds(fromIso, toIso)) {
      perDay.merge(r.getRecordedFor(), r.getAmount().negate(), BigDecimal::add);
    }
    return perDay;
  }

  @Override
  public BigDecimal totalOutstanding() {
    return paymentService.duesAging().totalOutstanding();
  }

  private List<Payment> receipts(String fromIso, String toIso) {
    return payments.findReceiptsInRange(TenantContext.require(), fromIso, toIso);
  }

  private List<Payment> refunds(String fromIso, String toIso) {
    return payments.findRefundsInRange(TenantContext.require(), fromIso, toIso);
  }
}
