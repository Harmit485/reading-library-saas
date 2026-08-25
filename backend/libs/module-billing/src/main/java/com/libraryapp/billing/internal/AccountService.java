package com.libraryapp.billing.internal;

import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.membership.api.SubscriptionLedgerView;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * A member's money position, subscription by subscription.
 *
 * <p>Everything here follows one rule: compare what the library is <b>owed</b> with what it has
 * actually <b>received</b>. A positive gap is collectable, a negative gap is refundable — so the
 * reception desk gets a correct default amount for both actions instead of the operator guessing.
 *
 * <p>What "owed" means depends on where the subscription is in its life:
 *
 * <ul>
 *   <li><b>Running</b> (active/paused) — the whole price, the joining fee, and the security
 *       deposit, because these libraries collect the month up front and hold the deposit.
 *   <li><b>Expired</b> — price and joining fee stay earned; the deposit is only still owed while
 *       the member is seated somewhere, since a deposit is returned when someone leaves the
 *       library, not when a monthly term rolls over into the next one.
 *   <li><b>Cancelled mid-term</b> — only the days actually used are earned. The joining fee is not
 *       returned; the deposit is, if the plan says it is refundable.
 * </ul>
 *
 * <p>Crucially the refundable figure can never exceed what the member actually handed over. The
 * previous pro-rata calculation looked only at the plan terms, so a member who had paid ₹300 of a
 * ₹700 plan and cancelled on day one was owed a ₹900 "refund".
 */
@Service
public class AccountService {

  private final PaymentRepository payments;
  private final MembershipQuery membership;

  public AccountService(PaymentRepository payments, MembershipQuery membership) {
    this.payments = payments;
    this.membership = membership;
  }

  /** One subscription's money position. */
  public record SubscriptionAccount(
      String subscriptionId,
      String planName,
      String status,
      LocalDate startDate,
      LocalDate endDate,
      LocalDate cancelledOn,
      int durationDays,
      long daysUsed,
      BigDecimal price,
      BigDecimal joiningFee,
      BigDecimal securityDeposit,
      /** The slice of the plan price the library has earned. */
      BigDecimal consumed,
      /** Total the library is entitled to hold right now. */
      BigDecimal owed,
      BigDecimal paid,
      BigDecimal refunded,
      BigDecimal net,
      /** Still collectable — the default when recording a payment. */
      BigDecimal outstanding,
      /** Owed back to the member — the default when recording a refund. */
      BigDecimal refundable) {}

  /** The member's overall position, plus the per-subscription breakdown. */
  public record MemberAccount(
      String memberId,
      BigDecimal totalPaid,
      BigDecimal totalRefunded,
      BigDecimal netCollected,
      BigDecimal totalOwed,
      BigDecimal outstanding,
      BigDecimal refundable,
      int paymentCount,
      List<SubscriptionAccount> subscriptions) {}

  public MemberAccount forMember(String memberId) {
    String tenant = TenantContext.require();
    List<Payment> all = payments.findByTenantIdAndMemberId(tenant, memberId);

    Map<String, List<Payment>> bySub =
        all.stream()
            .filter(p -> p.getSubscriptionId() != null)
            .collect(Collectors.groupingBy(Payment::getSubscriptionId));

    List<SubscriptionLedgerView> subs = membership.subscriptionLedger(memberId);
    // A deposit only comes back when the member actually leaves — while any subscription
    // is still running, deposits on their older terms stay with the library.
    boolean stillSeated =
        subs.stream().anyMatch(s -> "ACTIVE".equals(s.status()) || "PAUSED".equals(s.status()));

    List<SubscriptionAccount> lines = new ArrayList<>();
    BigDecimal totalOwed = BigDecimal.ZERO;
    for (SubscriptionLedgerView s : subs) {
      List<Payment> mine = bySub.getOrDefault(s.subscriptionId(), List.of());
      BigDecimal paid = sum(mine, Payment.PAYMENT);
      BigDecimal refunded = sum(mine, Payment.REFUND);
      BigDecimal net = paid.subtract(refunded);

      long used = daysUsed(s);
      BigDecimal consumed = consumed(s, used);
      BigDecimal owed = owed(s, consumed, stillSeated);
      totalOwed = totalOwed.add(owed);

      BigDecimal gap = net.subtract(owed);
      lines.add(
          new SubscriptionAccount(
              s.subscriptionId(),
              s.planName(),
              s.status(),
              s.startDate(),
              s.endDate(),
              s.cancelledOn(),
              s.durationDays(),
              used,
              s.price(),
              s.joiningFee(),
              s.securityDeposit(),
              consumed,
              owed,
              paid,
              refunded,
              net,
              gap.signum() < 0 ? gap.negate() : BigDecimal.ZERO,
              gap.signum() > 0 ? gap : BigDecimal.ZERO));
    }

    BigDecimal totalPaid = sum(all, Payment.PAYMENT);
    BigDecimal totalRefunded = sum(all, Payment.REFUND);
    BigDecimal net = totalPaid.subtract(totalRefunded);
    BigDecimal gap = net.subtract(totalOwed);

    return new MemberAccount(
        memberId,
        totalPaid,
        totalRefunded,
        net,
        totalOwed,
        gap.signum() < 0 ? gap.negate() : BigDecimal.ZERO,
        gap.signum() > 0 ? gap : BigDecimal.ZERO,
        all.size(),
        lines);
  }

  // --- the money rules ------------------------------------------------------

  /** Days of the term the member actually had the seat for, clamped to the term length. */
  private long daysUsed(SubscriptionLedgerView s) {
    if (s.startDate() == null) {
      return 0;
    }
    LocalDate until =
        switch (s.status()) {
          case "CANCELLED" -> s.cancelledOn() != null ? s.cancelledOn() : LocalDate.now();
          case "EXPIRED" -> s.endDate();
          default -> LocalDate.now(); // running: only what has elapsed so far
        };
    if (until == null) {
      return 0;
    }
    long used = ChronoUnit.DAYS.between(s.startDate(), until);
    return Math.max(0, Math.min(used, s.durationDays()));
  }

  private BigDecimal consumed(SubscriptionLedgerView s, long used) {
    if (s.durationDays() <= 0 || s.price() == null) {
      return BigDecimal.ZERO;
    }
    return s.price()
        .multiply(BigDecimal.valueOf(used))
        .divide(BigDecimal.valueOf(s.durationDays()), 2, RoundingMode.HALF_UP);
  }

  private BigDecimal owed(SubscriptionLedgerView s, BigDecimal consumed, boolean stillSeated) {
    BigDecimal joining = nz(s.joiningFee());
    BigDecimal deposit = nz(s.securityDeposit());
    return switch (s.status()) {
        // Cancelled early: only the days used are earned. The joining fee is never returned;
        // the deposit goes back unless the plan says otherwise.
      case "CANCELLED" ->
          consumed.add(joining).add(s.securityDepositRefundable() ? BigDecimal.ZERO : deposit);
        // Ran its full course: the price is earned. The deposit is only released once the
        // member is no longer seated anywhere.
      case "EXPIRED" ->
          nz(s.price())
              .add(joining)
              .add(s.securityDepositRefundable() && !stillSeated ? BigDecimal.ZERO : deposit);
        // Running: collected up front, deposit held.
      default -> nz(s.price()).add(joining).add(deposit);
    };
  }

  private static BigDecimal sum(List<Payment> ps, String type) {
    return ps.stream()
        .filter(p -> type.equals(p.getType()))
        .map(Payment::getAmount)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  private static BigDecimal nz(BigDecimal b) {
    return b == null ? BigDecimal.ZERO : b;
  }
}
