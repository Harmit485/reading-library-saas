package library.management.exception;

/** Member already holds an active subscription on an overlapping shift. → HTTP 400. */
public class ShiftOverlapException extends RuntimeException {
    public ShiftOverlapException(String shiftId) {
        super("member already booked on an overlapping shift; new=" + shiftId);
    }
}
