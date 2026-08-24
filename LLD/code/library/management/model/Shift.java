package library.management.model;

/**
 * A study time-window in a room, as minutes-from-midnight (360–720 = 6am–12pm).
 * Overlap is time-based: a member can't hold two seats on intersecting shifts.
 */
public record Shift(String id, String name, int startMin, int endMin) {
    public boolean overlaps(Shift other) {
        return this.startMin < other.endMin && other.startMin < this.endMin;
    }
}
