package library.management.model;

/**
 * How a plan grants a seat.
 * <ul>
 *   <li>{@code FIXED}    — member owns a specific seat for a shift.</li>
 *   <li>{@code FLOATING} — any free seat in the room, bounded by capacity.</li>
 * </ul>
 */
public enum AllocationMode { FIXED, FLOATING }
