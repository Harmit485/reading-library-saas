package library.management.model;

import java.time.LocalDate;

/**
 * Owner's request to allocate a seat to a member. {@code seatId} is required for
 * a FIXED plan and null for FLOATING (the room + shift are enough).
 */
public record AllocateSeatCommand(
        String memberId,
        String planId,
        String roomId,
        String seatId,     // nullable (FLOATING)
        String shiftId,
        LocalDate startDate) {}
