package com.libraryapp.billing.internal;

import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.events.payload.PaymentRecorded;
import com.libraryapp.membership.api.MemberView;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.membership.api.SubscriptionBillingView;
import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.common.SequenceGenerator;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Payment recording, receipts, and dues. Cash-first (mode defaults to CASH); {@code recordedFor}
 * supports backdating within a tenant-configured window; the receipt number is gap-free per tenant.
 */
@Service
public class PaymentService {

  private static final Set<String> VALID_MODES =
      Set.of(Payment.MODE_CASH, Payment.MODE_UPI, Payment.MODE_CARD, Payment.MODE_BANK_TRANSFER);

  /** 2-digit state code + 10-char PAN + entity number + 'Z' + checksum. */
  private static final Pattern GSTIN_PATTERN =
      Pattern.compile("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[A-Z0-9]$");

  private final PaymentRepository payments;
  private final BillingProfileRepository profiles;
  private final MembershipQuery membership;
  private final SequenceGenerator sequences;
  private final ReceiptPdfService receiptPdf;
  private final DomainEventPublisher events;
  private final AuditService audit;
  private final int maxBackdateDays;
  private final long receiptStart;

  public PaymentService(
      PaymentRepository payments,
      BillingProfileRepository profiles,
      MembershipQuery membership,
      SequenceGenerator sequences,
      ReceiptPdfService receiptPdf,
      DomainEventPublisher events,
      AuditService audit,
      @Value("${app.payment.max-backdate-days:30}") int maxBackdateDays,
      @Value("${app.billing.receipt-start:1}") long receiptStart) {
    this.payments = payments;
    this.profiles = profiles;
    this.membership = membership;
    this.sequences = sequences;
    this.receiptPdf = receiptPdf;
    this.events = events;
    this.audit = audit;
    this.maxBackdateDays = maxBackdateDays;
    this.receiptStart = receiptStart;
  }

  public record RecordCommand(
      String memberId,
      String subscriptionId,
      BigDecimal amount,
      String mode,
      String reference,
      String recordedFor,
      String collectedBy,
      String type,
      String note) {}

  public record Bucket(String label, long count, BigDecimal amount) {}

  public record DueLine(
      String memberId,
      String memberName,
      String subscriptionId,
      BigDecimal outstanding,
      long ageDays) {}

  public record DuesReport(
      BigDecimal totalOutstanding,
      Bucket bucket0to7,
      Bucket bucket8to30,
      Bucket bucket30plus,
      List<DueLine> lines) {}

  public Payment record(RecordCommand cmd) {
    MemberView member =
        membership
            .memberById(cmd.memberId())
            .orElseThrow(() -> ApiException.notFound("Member not found"));
    if (cmd.amount() == null || cmd.amount().signum() <= 0) {
      throw ApiException.badRequest("Amount must be positive");
    }
    boolean isRefund = Payment.REFUND.equals(cmd.type());
    if (isRefund && cmd.subscriptionId() != null) {
      BigDecimal netPaid = paidForSubscription(cmd.subscriptionId());
      if (cmd.amount().compareTo(netPaid) > 0) {
        throw ApiException.badRequest(
            "Refund amount (₹"
                + cmd.amount().toPlainString()
                + ") exceeds the amount paid so far (₹"
                + netPaid.toPlainString()
                + ") for this subscription");
      }
    }
    LocalDate today = LocalDate.now();
    LocalDate recordedFor = cmd.recordedFor() != null ? LocalDate.parse(cmd.recordedFor()) : today;
    if (recordedFor.isAfter(today)) {
      throw ApiException.badRequest("recordedFor cannot be in the future");
    }
    if (recordedFor.isBefore(today.minusDays(maxBackdateDays))) {
      throw ApiException.badRequest(
          "Backdating beyond " + maxBackdateDays + " days is not allowed");
    }

    String mode = cmd.mode() == null ? Payment.MODE_CASH : cmd.mode();
    if (!VALID_MODES.contains(mode)) {
      throw ApiException.badRequest("mode must be one of CASH, UPI, CARD, BANK_TRANSFER");
    }

    Payment p = new Payment();
    p.setMemberId(cmd.memberId());
    p.setSubscriptionId(cmd.subscriptionId());
    p.setAmount(cmd.amount());
    p.setMode(mode);
    p.setReference(cmd.reference());
    p.setRecordedFor(recordedFor.toString());
    p.setBackdated(recordedFor.isBefore(today));
    p.setCollectedBy(cmd.collectedBy());
    p.setType(isRefund ? Payment.REFUND : Payment.PAYMENT);
    p.setNote(cmd.note());
    p.setReceiptNumber(nextReceiptNumber());
    Payment saved = payments.save(p);

    audit.record(
        isRefund ? AuditActions.REFUND_ISSUED : AuditActions.PAYMENT_RECORDED,
        "Payment",
        saved.getId(),
        null,
        Map.of(
            "receiptNumber", saved.getReceiptNumber(),
            "amount", saved.getAmount().toPlainString(),
            "mode", saved.getMode(),
            "memberId", saved.getMemberId(),
            "type", saved.getType(),
            "backdated", saved.isBackdated()),
        (isRefund ? "Refund" : "Payment")
            + " "
            + saved.getReceiptNumber()
            + " of ₹"
            + saved.getAmount().toPlainString()
            + " for "
            + member.fullName());

    if (Payment.PAYMENT.equals(saved.getType())) {
      events.publish(
          TenantContext.require(),
          new PaymentRecorded(
              member.id(),
              member.fullName(),
              member.primaryMobile(),
              saved.getAmount().toPlainString(),
              saved.getReceiptNumber(),
              saved.getMode()));
    }
    return saved;
  }

  public List<Payment> byMember(String memberId) {
    return payments.findByTenantIdAndMemberId(TenantContext.require(), memberId);
  }

  /** Net amount paid so far on a subscription — receipts minus any refunds already issued. */
  public BigDecimal paidForSubscription(String subscriptionId) {
    List<Payment> all =
        payments.findByTenantIdAndSubscriptionId(TenantContext.require(), subscriptionId);
    BigDecimal paid =
        all.stream()
            .filter(p -> Payment.PAYMENT.equals(p.getType()))
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal refunded =
        all.stream()
            .filter(p -> Payment.REFUND.equals(p.getType()))
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    return paid.subtract(refunded);
  }

  public byte[] receiptPdf(String paymentId) {
    Payment p =
        payments.findById(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
    BillingProfile profile = profiles.findById(TenantContext.require()).orElse(null);
    String memberName = membership.memberById(p.getMemberId()).map(m -> m.fullName()).orElse("");
    return receiptPdf.build(p, profile, memberName);
  }

  public DuesReport duesAging() {
    LocalDate today = LocalDate.now();
    long c1 = 0, c2 = 0, c3 = 0;
    BigDecimal a1 = BigDecimal.ZERO,
        a2 = BigDecimal.ZERO,
        a3 = BigDecimal.ZERO,
        total = BigDecimal.ZERO;
    List<DueLine> lines = new ArrayList<>();

    for (SubscriptionBillingView sub : membership.allActiveSubscriptions()) {
      // Everything chargeable — plan price plus any joining fee and deposit still unpaid —
      // so this matches the amount the collect-payment form defaults to.
      BigDecimal paid = paidForSubscription(sub.subscriptionId());
      BigDecimal outstanding = sub.totalChargeable().subtract(paid);
      if (outstanding.signum() <= 0) {
        continue;
      }
      long age = sub.startDate() == null ? 0 : ChronoUnit.DAYS.between(sub.startDate(), today);
      lines.add(
          new DueLine(sub.memberId(), sub.memberName(), sub.subscriptionId(), outstanding, age));
      total = total.add(outstanding);
      if (age <= 7) {
        c1++;
        a1 = a1.add(outstanding);
      } else if (age <= 30) {
        c2++;
        a2 = a2.add(outstanding);
      } else {
        c3++;
        a3 = a3.add(outstanding);
      }
    }
    return new DuesReport(
        total,
        new Bucket("0-7", c1, a1),
        new Bucket("8-30", c2, a2),
        new Bucket("30+", c3, a3),
        lines);
  }

  // --- GST report (M10) -------------------------------------------------------

  public record GstReport(
      String month,
      String gstin,
      String legalName,
      int gstRatePercent,
      BigDecimal grossCollections,
      BigDecimal refunds,
      BigDecimal netCollections,
      BigDecimal taxableValue,
      BigDecimal totalTax,
      BigDecimal cgst,
      BigDecimal sgst,
      long receiptCount,
      Map<String, BigDecimal> modeSplit) {}

  /**
   * Monthly GST summary. Plan prices are treated as GST-inclusive (the B2C norm here), so the
   * taxable value is backed out of net collections: {@code taxable = net × 100 / (100 + rate)}. Tax
   * splits equally into CGST + SGST (intra-state supply — a library serves its own city).
   */
  public GstReport gstReport(String yearMonth, int ratePercent) {
    if (ratePercent <= 0 || ratePercent > 100) {
      throw ApiException.badRequest("ratePercent must be between 1 and 100");
    }
    YearMonth ym;
    try {
      ym = YearMonth.parse(yearMonth);
    } catch (DateTimeParseException e) {
      throw ApiException.badRequest("month must be in YYYY-MM format");
    }
    String from = ym.atDay(1).toString();
    String to = ym.atEndOfMonth().toString();
    String tenant = TenantContext.require();

    List<Payment> receipts = payments.findReceiptsInRange(tenant, from, to);
    BigDecimal gross =
        receipts.stream().map(Payment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal refunds =
        payments.findRefundsInRange(tenant, from, to).stream()
            .map(Payment::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal net = gross.subtract(refunds);

    BigDecimal divisor = BigDecimal.valueOf(100L + ratePercent);
    BigDecimal taxable =
        net.multiply(BigDecimal.valueOf(100)).divide(divisor, 2, RoundingMode.HALF_UP);
    BigDecimal tax = net.subtract(taxable);
    BigDecimal half = tax.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);

    Map<String, BigDecimal> modeSplit = new TreeMap<>();
    receipts.forEach(
        p ->
            modeSplit.merge(
                p.getMode() == null ? "CASH" : p.getMode(), p.getAmount(), BigDecimal::add));

    BillingProfile profile = profiles.findById(tenant).orElse(null);
    return new GstReport(
        yearMonth,
        profile != null ? profile.getGstin() : null,
        profile != null ? profile.getLegalName() : null,
        ratePercent,
        gross,
        refunds,
        net,
        taxable,
        tax,
        half,
        tax.subtract(half),
        receipts.size(),
        modeSplit);
  }

  public BillingProfile profile() {
    return profiles
        .findById(TenantContext.require())
        .orElseThrow(() -> ApiException.notFound("Billing profile not found"));
  }

  public BillingProfile updateProfile(String legalName, String gstin, String address) {
    BillingProfile p = profile();
    if (legalName != null) {
      p.setLegalName(legalName);
    }
    if (gstin != null && !gstin.isBlank() && !GSTIN_PATTERN.matcher(gstin).matches()) {
      throw ApiException.badRequest("gstin must be a valid 15-character GSTIN");
    }
    p.setGstin(gstin);
    p.setAddress(address);
    return profiles.save(p);
  }

  private String nextReceiptNumber() {
    long number = receiptStart - 1 + sequences.next("receipt");
    return String.format(Locale.ROOT, "%06d", number);
  }
}
