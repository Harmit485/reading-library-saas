package com.libraryapp.events.payload;

import com.libraryapp.events.DomainEvent;

/** Emitted when a seat is allocated to a member (SEAT_EVENTS topic). */
public record SeatAllocated(String memberId, String seatId, String shiftId, String subscriptionId)
    implements DomainEvent {
  public static final String TYPE = "seat.allocated.v1";

  @Override
  public String type() {
    return TYPE;
  }
}
