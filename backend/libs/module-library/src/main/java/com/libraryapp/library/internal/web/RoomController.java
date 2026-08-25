package com.libraryapp.library.internal.web;

import com.libraryapp.library.internal.AllocationMode;
import com.libraryapp.library.internal.CellType;
import com.libraryapp.library.internal.GenderPolicy;
import com.libraryapp.library.internal.Room;
import com.libraryapp.library.internal.RoomService;
import com.libraryapp.library.internal.Seat;
import com.libraryapp.library.internal.SeatStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

  private final RoomService roomService;

  public RoomController(RoomService roomService) {
    this.roomService = roomService;
  }

  public record CreateRoomRequest(
      @NotBlank String name,
      GenderPolicy genderPolicy,
      boolean ac,
      AllocationMode allocationMode,
      @Positive int rows,
      @Positive int cols,
      List<List<CellType>> layout,
      List<String> amenities) {}

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Room create(@Valid @RequestBody CreateRoomRequest r) {
    return roomService.create(
        new RoomService.CreateRoomCommand(
            r.name(),
            r.genderPolicy(),
            r.ac(),
            r.allocationMode(),
            r.rows(),
            r.cols(),
            r.layout(),
            r.amenities()));
  }

  @GetMapping
  public List<Room> list() {
    return roomService.list();
  }

  @GetMapping("/{id}")
  public Room get(@PathVariable String id) {
    return roomService.get(id);
  }

  @GetMapping("/{id}/seats")
  public List<Seat> seats(@PathVariable String id) {
    return roomService.seatsOf(id);
  }

  /** Append more seats to a room (added as new rows at the bottom of the grid). */
  public record AddSeatsRequest(@Positive int count) {}

  @PostMapping("/{id}/seats")
  @ResponseStatus(HttpStatus.CREATED)
  public List<Seat> addSeats(@PathVariable String id, @Valid @RequestBody AddSeatsRequest r) {
    return roomService.addSeats(id, r.count());
  }

  // --- updates --------------------------------------------------------------

  public record UpdateRoomRequest(
      String name,
      GenderPolicy genderPolicy,
      Boolean ac,
      AllocationMode allocationMode,
      List<String> amenities) {}

  @PatchMapping("/{id}")
  public Room update(@PathVariable String id, @RequestBody UpdateRoomRequest r) {
    return roomService.update(
        id,
        new RoomService.RoomUpdate(
            r.name(), r.genderPolicy(), r.ac(), r.allocationMode(), r.amenities()));
  }

  public record UpdateSeatRequest(
      String seatNumber,
      SeatStatus status,
      Boolean nearWindow,
      Boolean plugPoint,
      Boolean locker) {}

  @PatchMapping("/{roomId}/seats/{seatId}")
  public Seat updateSeat(
      @PathVariable String roomId, @PathVariable String seatId, @RequestBody UpdateSeatRequest r) {
    return roomService.updateSeat(
        roomId,
        seatId,
        new RoomService.SeatUpdate(
            r.seatNumber(), r.status(), r.nearWindow(), r.plugPoint(), r.locker()));
  }

  /**
   * Delete a room and its seats. Callers should ensure no active allocations reference the room
   * first (the UI blocks it when the map shows occupants).
   */
  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable String id) {
    roomService.delete(id);
  }
}
