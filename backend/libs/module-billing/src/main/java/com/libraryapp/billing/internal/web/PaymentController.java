package com.libraryapp.billing.internal.web;

import com.libraryapp.billing.internal.Payment;
import com.libraryapp.billing.internal.PaymentService;
import com.libraryapp.platform.idempotency.Idempotent;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

  private final PaymentService paymentService;

  public PaymentController(PaymentService paymentService) {
    this.paymentService = paymentService;
  }

  public record RecordRequest(
      @NotBlank String memberId,
      String subscriptionId,
      @NotNull BigDecimal amount,
      String mode,
      String reference,
      String recordedFor,
      String collectedBy,
      String type,
      String note) {}

  /**
   * Send an {@code Idempotency-Key} header to make a retried POST (e.g. after a flaky network on
   * the reception desk) return the original payment instead of recording it twice.
   */
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Idempotent
  public Payment record(@Valid @RequestBody RecordRequest r) {
    return paymentService.record(
        new PaymentService.RecordCommand(
            r.memberId(),
            r.subscriptionId(),
            r.amount(),
            r.mode(),
            r.reference(),
            r.recordedFor(),
            r.collectedBy(),
            r.type(),
            r.note()));
  }

  @GetMapping
  public List<Payment> byMember(@RequestParam String memberId) {
    return paymentService.byMember(memberId);
  }

  @GetMapping("/{id}/receipt.pdf")
  public ResponseEntity<byte[]> receipt(@PathVariable String id) {
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_PDF)
        .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"receipt.pdf\"")
        .body(paymentService.receiptPdf(id));
  }

  @GetMapping("/dues")
  public PaymentService.DuesReport dues() {
    return paymentService.duesAging();
  }

  /** Monthly GST summary, e.g. {@code ?month=2026-07}. Rate is overridable per call. */
  @GetMapping("/reports/gst")
  public PaymentService.GstReport gst(
      @RequestParam String month, @RequestParam(defaultValue = "18") int ratePercent) {
    return paymentService.gstReport(month, ratePercent);
  }
}
