package library.management.exception;

/** An entity referenced by id does not exist. → HTTP 404. */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String what) { super("not found: " + what); }
}
