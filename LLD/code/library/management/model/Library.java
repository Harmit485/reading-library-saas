package library.management.model;

import library.management.exception.NotFoundException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Aggregate root for one library's <b>master data</b>: its owner, rooms (each
 * with seats + shifts), plans, and members. This is the structural graph the
 * owner configures; operational records (subscriptions, payments, attendance,
 * expenses) live in their managers. Lookups throw {@link NotFoundException} so
 * callers never juggle {@code Optional}s.
 */
public final class Library {

    private final String id;
    private final String name;
    private final Owner owner;
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<String, Plan> plans = new ConcurrentHashMap<>();
    private final Map<String, Member> members = new ConcurrentHashMap<>();

    public Library(String id, String name, Owner owner) {
        this.id = id;
        this.name = name;
        this.owner = owner;
    }

    public Room addRoom(Room room)       { rooms.put(room.id(), room); return room; }
    public Plan addPlan(Plan plan)       { plans.put(plan.id(), plan); return plan; }
    public Member addMember(Member m)    { members.put(m.id(), m); return m; }

    public Room room(String id)     { return require(rooms.get(id), "room " + id); }
    public Plan plan(String id)     { return require(plans.get(id), "plan " + id); }
    public Member member(String id) { return require(members.get(id), "member " + id); }

    /** Find which room a seat belongs to (seats are unique across the library). */
    public Room roomOfSeat(String seatId) {
        return rooms.values().stream()
                .filter(r -> r.findSeat(seatId).isPresent())
                .findFirst()
                .orElseThrow(() -> new NotFoundException("seat " + seatId));
    }

    public List<Room> rooms()     { return new ArrayList<>(rooms.values()); }
    public List<Member> members() { return new ArrayList<>(members.values()); }
    public String id()            { return id; }
    public String name()          { return name; }
    public Owner owner()          { return owner; }

    private static <T> T require(T value, String what) {
        if (value == null) throw new NotFoundException(what);
        return value;
    }
}
