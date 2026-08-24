package com.libraryapp.billing.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.math.BigDecimal;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A recorded payment (or refund). {@code recordedFor} is the business date (ISO string,
 * backdatable) — distinct from the audit {@code createdAt}. Receipt numbers are gap-free per
 * tenant.
 */
@Document("payments")
public class Payment extends TenantAwareDocument {

  public static final String PAYMENT = "PAYMENT";
  public static final String REFUND = "REFUND";

  public static final String MODE_CASH = "CASH";
  public static final String MODE_UPI = "UPI";
  public static final String MODE_CARD = "CARD";
  public static final String MODE_BANK_TRANSFER = "BANK_TRANSFER";

  private String memberId;
  private String subscriptionId;
  private BigDecimal amount = BigDecimal.ZERO;
  private String mode; // CASH, UPI, CARD, BANK_TRANSFER
  private String reference; // txn ref for non-cash
  private String recordedFor; // ISO date (business date, backdatable)
  private String collectedBy;
  private String receiptNumber;
  private String type = PAYMENT;
  private String note;
  private boolean backdated;

  public String getMemberId() {
    return memberId;
  }

  public void setMemberId(String memberId) {
    this.memberId = memberId;
  }

  public String getSubscriptionId() {
    return subscriptionId;
  }

  public void setSubscriptionId(String subscriptionId) {
    this.subscriptionId = subscriptionId;
  }

  public BigDecimal getAmount() {
    return amount;
  }

  public void setAmount(BigDecimal amount) {
    this.amount = amount;
  }

  public String getMode() {
    return mode;
  }

  public void setMode(String mode) {
    this.mode = mode;
  }

  public String getReference() {
    return reference;
  }

  public void setReference(String reference) {
    this.reference = reference;
  }

  public String getRecordedFor() {
    return recordedFor;
  }

  public void setRecordedFor(String recordedFor) {
    this.recordedFor = recordedFor;
  }

  public String getCollectedBy() {
    return collectedBy;
  }

  public void setCollectedBy(String collectedBy) {
    this.collectedBy = collectedBy;
  }

  public String getReceiptNumber() {
    return receiptNumber;
  }

  public void setReceiptNumber(String receiptNumber) {
    this.receiptNumber = receiptNumber;
  }

  public String getType() {
    return type;
  }

  public void setType(String type) {
    this.type = type;
  }

  public String getNote() {
    return note;
  }

  public void setNote(String note) {
    this.note = note;
  }

  public boolean isBackdated() {
    return backdated;
  }

  public void setBackdated(boolean backdated) {
    this.backdated = backdated;
  }
}
