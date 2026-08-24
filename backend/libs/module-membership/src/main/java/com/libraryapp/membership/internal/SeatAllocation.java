package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.time.Instant;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Binds a seat+shift to a member for the life of a subscription. The durable "one active allocation
 * per (seat, shift)" guarantee is a <b>partial unique index</b> on (tenantId, seatId, shiftId)
 * filtered to {@code status = ACTIVE} (created in {@code AllocationIndexes}); optimistic locking
 * (@Version, inherited) guards concurrent updates.
 */
@Document("seat_allocations")
public class SeatAllocation extends TenantAwareDocument {

  public static final String ACTIVE = "ACTIVE";
  public static final String RELEASED = "RELEASED";

  private String seatId;
  private String shiftId;
  private String roomId;
  private String memberId;
  private String subscriptionId;
  private String status = ACTIVE;
  private Instant releasedAt;

  public SeatAllocation() {}

  public SeatAllocation(String seatId, String shiftId, String roomId, String memberId) {
    this.seatId = seatId;
    this.shiftId = shiftId;
    this.roomId = roomId;
    this.memberId = memberId;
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

  public String getRoomId() {
    return roomId;
  }

  public String getMemberId() {
    return memberId;
  }

  public String getSubscriptionId() {
    return subscriptionId;
  }

  public void setSubscriptionId(String subscriptionId) {
    this.subscriptionId = subscriptionId;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public Instant getReleasedAt() {
    return releasedAt;
  }

  public void setReleasedAt(Instant releasedAt) {
    this.releasedAt = releasedAt;
  }
}
