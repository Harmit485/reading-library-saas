package library.management.exception;

/** A gender-restricted room refused this member. → HTTP 400. */
public class GenderPolicyException extends RuntimeException {
    public GenderPolicyException(String message) { super(message); }
}
