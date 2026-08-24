package library.management.exception;

/** The room is already at live check-in capacity. → HTTP 409. */
public class CapacityFullException extends RuntimeException {
    public CapacityFullException(String roomId) { super("room at capacity: " + roomId); }
}
