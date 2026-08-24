package library.management.exception;

/** The seat/shift is already taken, or the floating room is at capacity. → HTTP 409. */
public class SeatUnavailableException extends RuntimeException {
    public SeatUnavailableException(String detail) { super("seat unavailable: " + detail); }
}
