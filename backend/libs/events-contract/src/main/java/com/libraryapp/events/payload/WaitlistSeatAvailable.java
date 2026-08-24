package com.libraryapp.events.payload;

import com.libraryapp.events.DomainEvent;

/**
 * Emitted when a released seat is offered to the next member on the waitlist (SEAT_EVENTS topic).
 * Consumed by notifications to alert the member.
 */
public record WaitlistSeatAvailable(
    String memberId, String roomId, String shiftId, String claimDeadline) implements DomainEvent {
  public static final String TYPE = "seat.waitlist.available.v1";

  @Override
  public String type() {
    return TYPE;
  }
}
