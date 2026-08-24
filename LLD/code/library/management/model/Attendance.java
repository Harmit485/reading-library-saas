package library.management.model;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A single visit: check-in, and later check-out. {@code checkedIn()} is derived
 * from whether {@code checkOutAt} is set — no separate status field to keep in
 * sync.
 */
public final class Attendance {

    private final String id;
    private final String memberId;
    private final String roomId;
    private final LocalDate date;
    private final Instant checkInAt;
    private Instant checkOutAt;

    public Attendance(String memberId, String roomId, LocalDate date, Instant checkInAt) {
        this.id = UUID.randomUUID().toString();
        this.memberId = memberId;
        this.roomId = roomId;
        this.date = date;
        this.checkInAt = checkInAt;
    }

    public void checkOut(Instant at) { this.checkOutAt = at; }

    public boolean checkedIn()   { return checkOutAt == null; }
    public String id()           { return id; }
    public String memberId()     { return memberId; }
    public String roomId()       { return roomId; }
    public LocalDate date()      { return date; }
}
