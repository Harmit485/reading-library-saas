package com.libraryapp.library.api;

import java.util.List;
import java.util.Optional;

/**
 * PUBLIC read API of the library module — the ONLY surface other modules use to read
 * rooms/seats/shifts/plans. Membership uses it for seat allocation.
 */
public interface LibraryQuery {

  Optional<SeatView> seat(String seatId);

  Optional<ShiftView> shift(String shiftId);

  Optional<RoomView> room(String roomId);

  Optional<PlanView> plan(String planId);

  List<SeatView> seatsInRoom(String roomId);

  /** All shifts for the current tenant (for occupancy breakdowns). */
  List<ShiftView> shifts();

  /** Total ACTIVE seats across all rooms (occupancy denominator). */
  long activeSeatCount();

  /** Active plans for the current tenant (public pricing). */
  List<PlanView> activePlans();
}
