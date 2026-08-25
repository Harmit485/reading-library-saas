package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.data.annotation.Transient;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A member's paid subscription to a seat+shift. Snapshots the plan at purchase time
 * (name/price/duration/fees) so later plan edits never rewrite history.
 */
@Document("subscriptions")
public class Subscription extends TenantAwareDocument {

  public static final String ACTIVE = "ACTIVE";
  public static final String PAUSED = "PAUSED";
  public static final String CANCELLED = "CANCELLED";
  public static final String EXPIRED = "EXPIRED";

  /** Admin-facing display name for a subscription status, in place of the raw enum constant. */
  public static String displayLabel(String status) {
    if (status == null) {
      return "Unknown";
    }
    return switch (status) {
      case ACTIVE -> "Active";
      case PAUSED -> "Paused";
      case CANCELLED -> "Cancelled";
      case EXPIRED -> "Expired";
      default -> status;
    };
  }

  private String memberId;
  private String planId;
  private String seatId;
  private String roomId;
  private String shiftId;

  private LocalDate startDate;
  private LocalDate endDate;
  private String status = ACTIVE;
  private int pausedDays;
  private LocalDate pausedOn;

  // plan snapshot
  private String planName;
  private String allocationMode;
  private int durationDays;
  private BigDecimal price = BigDecimal.ZERO;
  private BigDecimal joiningFee = BigDecimal.ZERO;
  private BigDecimal securityDeposit = BigDecimal.ZERO;
  // Defaults true so pre-existing documents (field absent) keep refunding as before.
  private boolean securityDepositRefundable = true;

  private BigDecimal refundAmount; // set on cancel

  /**
   * The day the subscription stopped being usable. Frozen at cancellation so the "days consumed"
   * calculation doesn't keep growing afterwards; null while the subscription is still running.
   */
  private LocalDate cancelledOn;

  // Read-only allocation labels resolved from the library module at query time (not persisted);
  // let the UI show a friendly "Room-Seat" without a second round-trip. See
  // SubscriptionLifecycleService#list.
  @Transient private String roomName;
  @Transient private String seatNumber;

  public String getMemberId() {
    return memberId;
  }

  public void setMemberId(String memberId) {
    this.memberId = memberId;
  }

  public String getPlanId() {
    return planId;
  }

  public void setPlanId(String planId) {
    this.planId = planId;
  }

  public String getSeatId() {
    return seatId;
  }

  public void setSeatId(String seatId) {
    this.seatId = seatId;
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

  public LocalDate getStartDate() {
    return startDate;
  }

  public void setStartDate(LocalDate startDate) {
    this.startDate = startDate;
  }

  public LocalDate getEndDate() {
    return endDate;
  }

  public void setEndDate(LocalDate endDate) {
    this.endDate = endDate;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public int getPausedDays() {
    return pausedDays;
  }

  public void setPausedDays(int pausedDays) {
    this.pausedDays = pausedDays;
  }

  public LocalDate getPausedOn() {
    return pausedOn;
  }

  public void setPausedOn(LocalDate pausedOn) {
    this.pausedOn = pausedOn;
  }

  public String getPlanName() {
    return planName;
  }

  public void setPlanName(String planName) {
    this.planName = planName;
  }

  public String getAllocationMode() {
    return allocationMode;
  }

  public void setAllocationMode(String allocationMode) {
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

  public LocalDate getCancelledOn() {
    return cancelledOn;
  }

  public void setCancelledOn(LocalDate cancelledOn) {
    this.cancelledOn = cancelledOn;
  }

  public BigDecimal getRefundAmount() {
    return refundAmount;
  }

  public void setRefundAmount(BigDecimal refundAmount) {
    this.refundAmount = refundAmount;
  }

  public String getRoomName() {
    return roomName;
  }

  public void setRoomName(String roomName) {
    this.roomName = roomName;
  }

  public String getSeatNumber() {
    return seatNumber;
  }

  public void setSeatNumber(String seatNumber) {
    this.seatNumber = seatNumber;
  }
}
