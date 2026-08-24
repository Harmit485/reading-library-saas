package com.libraryapp.library.api;

/** Read-only seat projection exposed to other modules. */
public record SeatView(
    String id, String roomId, int row, int col, String seatNumber, String status) {

  public static final String STATUS_ACTIVE = "ACTIVE";
  public static final String STATUS_MAINTENANCE = "MAINTENANCE";
  public static final String STATUS_INACTIVE = "INACTIVE";
}
