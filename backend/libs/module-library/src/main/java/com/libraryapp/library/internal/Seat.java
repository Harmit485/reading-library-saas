package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A single seat, generated from a SEAT cell of a room's layout. The compound unique index prevents
 * two seats occupying the same grid cell in a room.
 */
@Document("seats")
@CompoundIndex(
    name = "tenant_room_cell_uq",
    def = "{'tenantId': 1, 'roomId': 1, 'row': 1, 'col': 1}",
    unique = true)
public class Seat extends TenantAwareDocument {

  private String roomId;
  private int row;
  private int col;
  private String seatNumber;
  private boolean nearWindow;
  private boolean plugPoint;
  private boolean locker;
  private SeatStatus status = SeatStatus.ACTIVE;

  public Seat() {}

  public Seat(String roomId, int row, int col, String seatNumber) {
    this.roomId = roomId;
    this.row = row;
    this.col = col;
    this.seatNumber = seatNumber;
  }

  public String getRoomId() {
    return roomId;
  }

  public void setRoomId(String roomId) {
    this.roomId = roomId;
  }

  public int getRow() {
    return row;
  }

  public void setRow(int row) {
    this.row = row;
  }

  public int getCol() {
    return col;
  }

  public void setCol(int col) {
    this.col = col;
  }

  public String getSeatNumber() {
    return seatNumber;
  }

  public void setSeatNumber(String seatNumber) {
    this.seatNumber = seatNumber;
  }

  public boolean isNearWindow() {
    return nearWindow;
  }

  public void setNearWindow(boolean nearWindow) {
    this.nearWindow = nearWindow;
  }

  public boolean isPlugPoint() {
    return plugPoint;
  }

  public void setPlugPoint(boolean plugPoint) {
    this.plugPoint = plugPoint;
  }

  public boolean isLocker() {
    return locker;
  }

  public void setLocker(boolean locker) {
    this.locker = locker;
  }

  public SeatStatus getStatus() {
    return status;
  }

  public void setStatus(SeatStatus status) {
    this.status = status;
  }
}
