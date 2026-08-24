package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.math.BigDecimal;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A priced offering = (room + shift + allocation mode + duration) → price, plus fees. A
 * subscription snapshots the plan at purchase time (M3), so editing a plan never rewrites history.
 */
@Document("plans")
public class Plan extends TenantAwareDocument {

  private String name;
  private String roomId;
  private String shiftId;
  private AllocationMode allocationMode = AllocationMode.DEDICATED;
  private int durationDays;

  private BigDecimal price = BigDecimal.ZERO;
  private BigDecimal joiningFee = BigDecimal.ZERO;
  private BigDecimal securityDeposit = BigDecimal.ZERO;
  private boolean securityDepositRefundable = true;
  private BigDecimal lateFeePerDay = BigDecimal.ZERO;
  private BigDecimal discountPercent = BigDecimal.ZERO;
  private boolean active = true;

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getRoomId() {
    return roomId;
  }

  public void setRoomId(String roomId) {
    this.roomId = roomId;
  }

  public String getShiftId() {
    return shiftId;
  }

  public void setShiftId(String shiftId) {
    this.shiftId = shiftId;
  }

  public AllocationMode getAllocationMode() {
    return allocationMode;
  }

  public void setAllocationMode(AllocationMode allocationMode) {
    this.allocationMode = allocationMode;
  }

  public int getDurationDays() {
    return durationDays;
  }

  public void setDurationDays(int durationDays) {
    this.durationDays = durationDays;
  }

  public BigDecimal getPrice() {
    return price;
  }

  public void setPrice(BigDecimal price) {
    this.price = price;
  }

  public BigDecimal getJoiningFee() {
    return joiningFee;
  }

  public void setJoiningFee(BigDecimal joiningFee) {
    this.joiningFee = joiningFee;
  }

  public BigDecimal getSecurityDeposit() {
    return securityDeposit;
  }

  public void setSecurityDeposit(BigDecimal securityDeposit) {
    this.securityDeposit = securityDeposit;
  }

  public boolean isSecurityDepositRefundable() {
    return securityDepositRefundable;
  }

  public void setSecurityDepositRefundable(boolean securityDepositRefundable) {
    this.securityDepositRefundable = securityDepositRefundable;
  }

  public BigDecimal getLateFeePerDay() {
    return lateFeePerDay;
  }

  public void setLateFeePerDay(BigDecimal lateFeePerDay) {
    this.lateFeePerDay = lateFeePerDay;
  }

  public BigDecimal getDiscountPercent() {
    return discountPercent;
  }

  public void setDiscountPercent(BigDecimal discountPercent) {
    this.discountPercent = discountPercent;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }
}
