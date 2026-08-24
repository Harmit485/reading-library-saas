package com.libraryapp.operations.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.time.Instant;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One check-in session. Open while the member is present ({@code CHECKED_IN}); closed on manual
 * check-out or by the auto-checkout job. {@code date} (the check-in day) powers the attendance
 * calendar and reports.
 */
@Document("attendance")
@CompoundIndex(name = "tenant_member_date_idx", def = "{'tenantId': 1, 'memberId': 1, 'date': 1}")
public class Attendance extends TenantAwareDocument {

  public static final String CHECKED_IN = "CHECKED_IN";
  public static final String CHECKED_OUT = "CHECKED_OUT";
  public static final String AUTO_CHECKED_OUT = "AUTO_CHECKED_OUT";

  private String memberId;
  private String membershipId;
  private String fullName;
  private String roomId;
  private String seatId;
  private String shiftId;
  private String allocationMode;

  private Instant checkInAt;
  private Instant checkOutAt;

  /** Check-in day as an ISO string (yyyy-MM-dd) — date-only, timezone-safe. */
  private String date;

  private String status = CHECKED_IN;
  private String source; // QR or MANUAL

  public String getMemberId() {
    return memberId;
  }

  public void setMemberId(String memberId) {
    this.memberId = memberId;
  }

  public String getMembershipId() {
    return membershipId;
  }

  public void setMembershipId(String membershipId) {
    this.membershipId = membershipId;
  }

  public String getFullName() {
    return fullName;
  }

  public void setFullName(String fullName) {
    this.fullName = fullName;
  }

  public String getRoomId() {
    return roomId;
  }

  public void setRoomId(String roomId) {
    this.roomId = roomId;
  }

  public String getSeatId() {
    return seatId;
  }

  public void setSeatId(String seatId) {
    this.seatId = seatId;
  }

  public String getShiftId() {
    return shiftId;
  }

  public void setShiftId(String shiftId) {
    this.shiftId = shiftId;
  }

  public String getAllocationMode() {
    return allocationMode;
  }

  public void setAllocationMode(String allocationMode) {
    this.allocationMode = allocationMode;
  }

  public Instant getCheckInAt() {
    return checkInAt;
  }

  public void setCheckInAt(Instant checkInAt) {
    this.checkInAt = checkInAt;
  }

  public Instant getCheckOutAt() {
    return checkOutAt;
  }

  public void setCheckOutAt(Instant checkOutAt) {
    this.checkOutAt = checkOutAt;
  }

  public String getDate() {
    return date;
  }

  public void setDate(String date) {
    this.date = date;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public String getSource() {
    return source;
  }

  public void setSource(String source) {
    this.source = source;
  }
}
