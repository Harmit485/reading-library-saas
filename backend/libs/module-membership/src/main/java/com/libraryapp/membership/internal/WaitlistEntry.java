package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.time.Instant;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A member waiting for a seat in a (room, shift). On a release the head of the queue is promoted
 * (NOTIFIED) with a claim deadline.
 */
@Document("waitlist_entries")
public class WaitlistEntry extends TenantAwareDocument {

  public static final String WAITING = "WAITING";
  public static final String NOTIFIED = "NOTIFIED";
  public static final String CLAIMED = "CLAIMED";
  public static final String EXPIRED = "EXPIRED";

  private String roomId;
  private String shiftId;
  private String memberId;
  private String status = WAITING;
  private Instant notifiedAt;
  private Instant claimDeadline;

  public WaitlistEntry() {}

  public WaitlistEntry(String roomId, String shiftId, String memberId) {
    this.roomId = roomId;
    this.shiftId = shiftId;
    this.memberId = memberId;
  }

  public String getRoomId() {
    return roomId;
  }

  public String getShiftId() {
    return shiftId;
  }

  public String getMemberId() {
    return memberId;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public Instant getNotifiedAt() {
    return notifiedAt;
  }

  public void setNotifiedAt(Instant notifiedAt) {
    this.notifiedAt = notifiedAt;
  }

  public Instant getClaimDeadline() {
    return claimDeadline;
  }

  public void setClaimDeadline(Instant claimDeadline) {
    this.claimDeadline = claimDeadline;
  }
}
