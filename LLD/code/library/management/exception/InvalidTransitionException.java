package library.management.exception;

/** An illegal subscription lifecycle transition was attempted. → HTTP 409. */
public class InvalidTransitionException extends RuntimeException {
    public InvalidTransitionException(String from, String to) {
        super("illegal transition " + from + " -> " + to);
    }
}
