package com.libraryapp.library.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * Rooms and their generated seats. Creating a room materialises one {@link Seat} per SEAT cell of
 * the layout grid, numbered by grid position (row letter + column, e.g. {@code A1}).
 */
@Service
public class RoomService {

  private final RoomRepository rooms;
  private final SeatRepository seats;

  public RoomService(RoomRepository rooms, SeatRepository seats) {
    this.rooms = rooms;
    this.seats = seats;
  }

  public record CreateRoomCommand(
      String name,
      GenderPolicy genderPolicy,
      boolean ac,
      AllocationMode allocationMode,
      int rows,
      int cols,
      List<List<CellType>> layout,
      List<String> amenities) {}

  /** Sane grid bound: 60×60 = 3600 seats, far beyond any real reading hall. */
  private static final int MAX_GRID_DIMENSION = 60;

  public Room create(CreateRoomCommand cmd) {
    if (cmd.rows() <= 0 || cmd.cols() <= 0) {
      throw ApiException.badRequest("rows and cols must be positive");
    }
    if (cmd.rows() > MAX_GRID_DIMENSION || cmd.cols() > MAX_GRID_DIMENSION) {
      throw ApiException.badRequest("rows and cols cannot exceed " + MAX_GRID_DIMENSION);
    }
    List<List<CellType>> layout = normaliseLayout(cmd);

    Room room = new Room();
    room.setName(cmd.name());
    room.setGenderPolicy(cmd.genderPolicy() == null ? GenderPolicy.ANY : cmd.genderPolicy());
    room.setAc(cmd.ac());
    room.setAllocationMode(
        cmd.allocationMode() == null ? AllocationMode.DEDICATED : cmd.allocationMode());
    room.setRows(cmd.rows());
    room.setCols(cmd.cols());
    room.setLayout(layout);
    room.setAmenities(cmd.amenities() == null ? List.of() : cmd.amenities());
    Room saved = rooms.save(room);

    generateSeats(saved, layout);
    return saved;
  }

  public List<Room> list() {
    return rooms.findAll();
  }

  public Room get(String roomId) {
    return rooms.findById(roomId).orElseThrow(() -> ApiException.notFound("Room not found"));
  }

  public List<Seat> seatsOf(String roomId) {
    return seats.findByTenantIdAndRoomIdOrderByRowAscColAsc(TenantContext.require(), roomId);
  }

  // --- updates --------------------------------------------------------------

  /**
   * Partial update of a room's metadata. Null fields are left unchanged. Grid size/layout is
   * deliberately immutable here (it would orphan seats and existing allocations); seats are edited
   * individually.
   */
  public record RoomUpdate(
      String name,
      GenderPolicy genderPolicy,
      Boolean ac,
      AllocationMode allocationMode,
      List<String> amenities) {}

  public Room update(String roomId, RoomUpdate u) {
    Room room = get(roomId);
    if (u.name() != null) {
      if (u.name().isBlank()) {
        throw ApiException.badRequest("Room name cannot be blank");
      }
      room.setName(u.name().trim());
    }
    if (u.genderPolicy() != null) {
      room.setGenderPolicy(u.genderPolicy());
    }
    if (u.ac() != null) {
      room.setAc(u.ac());
    }
    if (u.allocationMode() != null) {
      room.setAllocationMode(u.allocationMode());
    }
    if (u.amenities() != null) {
      room.setAmenities(u.amenities());
    }
    return rooms.save(room);
  }

  /**
   * Delete a room and all of its seats. Seats are removed first so no orphans remain if the room
   * delete fails.
   */
  public void delete(String roomId) {
    Room room = get(roomId); // 404 if it doesn't exist / isn't this tenant's
    List<Seat> roomSeats =
        seats.findByTenantIdAndRoomIdOrderByRowAscColAsc(TenantContext.require(), roomId);
    if (!roomSeats.isEmpty()) {
      seats.deleteAll(roomSeats);
    }
    rooms.delete(room);
  }

  /**
   * Partial update of a single seat: its label/number, status and amenities. Seat numbers must be
   * unique within the room.
   */
  public record SeatUpdate(
      String seatNumber,
      SeatStatus status,
      Boolean nearWindow,
      Boolean plugPoint,
      Boolean locker) {}

  public Seat updateSeat(String roomId, String seatId, SeatUpdate u) {
    String tenant = TenantContext.require();
    Seat seat = seats.findById(seatId).orElseThrow(() -> ApiException.notFound("Seat not found"));
    if (!seat.getRoomId().equals(roomId)) {
      throw ApiException.badRequest("Seat does not belong to this room");
    }
    if (u.seatNumber() != null) {
      String number = u.seatNumber().trim();
      if (number.isEmpty()) {
        throw ApiException.badRequest("Seat number cannot be blank");
      }
      boolean duplicate =
          seats.findByTenantIdAndRoomIdAndSeatNumber(tenant, roomId, number).stream()
              .anyMatch(other -> !other.getId().equals(seatId));
      if (duplicate) {
        throw ApiException.conflict("Another seat in this room already uses \"" + number + "\"");
      }
      seat.setSeatNumber(number);
    }
    if (u.status() != null) {
      seat.setStatus(u.status());
    }
    if (u.nearWindow() != null) {
      seat.setNearWindow(u.nearWindow());
    }
    if (u.plugPoint() != null) {
      seat.setPlugPoint(u.plugPoint());
    }
    if (u.locker() != null) {
      seat.setLocker(u.locker());
    }
    return seats.save(seat);
  }

  /** Cap on how many seats a single "add seats" request may append. */
  private static final int MAX_SEATS_PER_ADD = 200;

  /**
   * Append {@code count} seats to a room as new rows at the bottom of the grid. Existing seats,
   * their numbers, and allocations are untouched; new seats continue the numbering after the
   * current count (skipping any number already taken by a renamed seat) and are laid out
   * left-to-right in fresh rows sized to the room's column count.
   */
  public List<Seat> addSeats(String roomId, int count) {
    if (count <= 0) {
      throw ApiException.badRequest("count must be positive");
    }
    if (count > MAX_SEATS_PER_ADD) {
      throw ApiException.badRequest("cannot add more than " + MAX_SEATS_PER_ADD + " seats at once");
    }
    Room room = get(roomId);
    int cols = Math.max(1, room.getCols());

    List<List<CellType>> layout = new ArrayList<>();
    if (room.getLayout() != null) {
      for (List<CellType> row : room.getLayout()) {
        layout.add(new ArrayList<>(row));
      }
    }

    List<Seat> existing = seatsOf(roomId);
    Set<String> usedNumbers = new HashSet<>();
    for (Seat s : existing) {
      usedNumbers.add(s.getSeatNumber());
    }

    List<Seat> batch = new ArrayList<>();
    int next = existing.size();
    int placed = 0;
    int r = layout.size();
    while (placed < count) {
      List<CellType> row = new ArrayList<>();
      for (int c = 0; c < cols; c++) {
        if (placed < count) {
          row.add(CellType.SEAT);
          next++;
          String number = String.valueOf(next);
          while (usedNumbers.contains(number)) {
            next++;
            number = String.valueOf(next);
          }
          usedNumbers.add(number);
          batch.add(new Seat(room.getId(), r, c, number));
          placed++;
        } else {
          row.add(CellType.BLOCKED);
        }
      }
      layout.add(row);
      r++;
    }

    room.setRows(layout.size());
    room.setLayout(layout);
    rooms.save(room);
    seats.saveAll(batch);
    return seatsOf(roomId);
  }

  /** If no explicit layout was given, treat the whole grid as seats. */
  private List<List<CellType>> normaliseLayout(CreateRoomCommand cmd) {
    if (cmd.layout() != null && !cmd.layout().isEmpty()) {
      if (cmd.layout().size() != cmd.rows()
          || cmd.layout().stream().anyMatch(r -> r.size() != cmd.cols())) {
        throw ApiException.badRequest("layout dimensions must match rows x cols");
      }
      return cmd.layout();
    }
    List<List<CellType>> grid = new ArrayList<>();
    for (int r = 0; r < cmd.rows(); r++) {
      List<CellType> row = new ArrayList<>();
      for (int c = 0; c < cmd.cols(); c++) {
        row.add(CellType.SEAT);
      }
      grid.add(row);
    }
    return grid;
  }

  /**
   * Seats are numbered sequentially 1..N in reading order (row by row); owners can rename any seat
   * afterwards via the seat-map editor. The grid row/col is still stored so the map keeps its
   * shape.
   */
  private void generateSeats(Room room, List<List<CellType>> layout) {
    List<Seat> batch = new ArrayList<>();
    int number = 0;
    for (int r = 0; r < layout.size(); r++) {
      List<CellType> row = layout.get(r);
      for (int c = 0; c < row.size(); c++) {
        if (row.get(c) == CellType.SEAT) {
          number++;
          batch.add(new Seat(room.getId(), r, c, String.valueOf(number)));
        }
      }
    }
    seats.saveAll(batch);
  }
}
