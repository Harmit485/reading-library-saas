package library.management.app;

import library.management.service.ActivityListener;

/** Prints the owner's live activity feed — a sample {@link ActivityListener}. */
public final class ConsoleActivityLog implements ActivityListener {
    public void onActivity(String message) {
        System.out.println("   · " + message);
    }
}
