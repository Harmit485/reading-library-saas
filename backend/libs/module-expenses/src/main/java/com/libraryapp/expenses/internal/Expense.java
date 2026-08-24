package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.math.BigDecimal;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * An expense. Optional approval workflow: staff-added expenses are PENDING until an owner approves
 * (only APPROVED count toward P&L). {@code recordedFor} is a backdatable ISO date; {@code
 * yearMonth} (yyyy-MM) powers monthly reports.
 */
@Document("expenses")
public class Expense extends TenantAwareDocument {

  public static final String PENDING = "PENDING";
  public static final String APPROVED = "APPROVED";

  private String category;
  private BigDecimal amount = BigDecimal.ZERO;
  private String vendorId;
  private String recordedFor; // ISO date
  private String yearMonth; // yyyy-MM
  private String note;
  private String billFileKey;
  private String status = APPROVED;
  private String createdBy;
  private String approvedBy;

  public String getCategory() {
    return category;
  }

  public void setCategory(String category) {
    this.category = category;
  }

  public BigDecimal getAmount() {
    return amount;
  }

  public void setAmount(BigDecimal amount) {
    this.amount = amount;
  }

  public String getVendorId() {
    return vendorId;
  }

  public void setVendorId(String vendorId) {
    this.vendorId = vendorId;
  }

  public String getRecordedFor() {
    return recordedFor;
  }

  public void setRecordedFor(String recordedFor) {
    this.recordedFor = recordedFor;
  }

  public String getYearMonth() {
    return yearMonth;
  }

  public void setYearMonth(String yearMonth) {
    this.yearMonth = yearMonth;
  }

  public String getNote() {
    return note;
  }

  public void setNote(String note) {
    this.note = note;
  }

  public String getBillFileKey() {
    return billFileKey;
  }

  public void setBillFileKey(String billFileKey) {
    this.billFileKey = billFileKey;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public String getCreatedBy() {
    return createdBy;
  }

  public void setCreatedBy(String createdBy) {
    this.createdBy = createdBy;
  }

  public String getApprovedBy() {
    return approvedBy;
  }

  public void setApprovedBy(String approvedBy) {
    this.approvedBy = approvedBy;
  }
}
