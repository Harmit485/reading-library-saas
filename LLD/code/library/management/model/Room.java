package library.management.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * A room the owner sets up: it holds seats and offers shifts. {@code capacity}
 * bounds FLOATING allocations and live occupancy; {@code genderPolicy} restricts
 * who may sit here ({@code ANY} = all). Mutable while the owner configures it.
 */
public final class Room {

    private final String id;
    private final String name;
    private final int capacity;
    private final Gender genderPolicy;
    private final List<Seat> seats = new ArrayList<>();
    private final List<Shift> shifts = new ArrayList<>();

    public Room(String id, String name, int capacity, Gender genderPolicy) {
        this.id = id;
        this.name = name;
        this.capacity = capacity;
        this.genderPolicy = genderPolicy;
    }

    public Room addSeat(Seat seat)   { seats.add(seat); return this; }
    public Room addShift(Shift shift) { shifts.add(shift); return this; }

    public Optional<Seat> findSeat(String seatId) {
        return seats.stream().filter(s -> s.id().equals(seatId)).findFirst();
    }

    public Optional<Shift> findShift(String shiftId) {
        return shifts.stream().filter(s -> s.id().equals(shiftId)).findFirst();
    }

    public String id()           { return id; }
    public String name()         { return name; }
    public int capacity()        { return capacity; }
    public Gender genderPolicy() { return genderPolicy; }
    public List<Seat> seats()    { return List.copyOf(seats); }
    public List<Shift> shifts()  { return List.copyOf(shifts); }
}
