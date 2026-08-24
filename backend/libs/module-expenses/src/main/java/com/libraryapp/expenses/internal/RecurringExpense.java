package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.math.BigDecimal;
import org.springframework.data.mongodb.core.mapping.Document;

/** A monthly recurring expense; the scheduler materialises PENDING drafts. */
@Document("recurring_expenses")
public class RecurringExpense extends TenantAwareDocument {
  private String category;
  private BigDecimal amount = BigDecimal.ZERO;
  private String vendorId;
  private int dayOfMonth;
  private String note;
  private String nextRunDate; // ISO date
  private boolean active = true;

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

  public int getDayOfMonth() {
    return dayOfMonth;
  }

  public void setDayOfMonth(int dayOfMonth) {
    this.dayOfMonth = dayOfMonth;
  }

  public String getNote() {
    return note;
  }

  public void setNote(String note) {
    this.note = note;
  }

  public String getNextRunDate() {
    return nextRunDate;
  }

  public void setNextRunDate(String nextRunDate) {
    this.nextRunDate = nextRunDate;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }
}
