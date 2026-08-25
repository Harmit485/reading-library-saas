package com.libraryapp.membership.api;

import java.time.Instant;

/**
 * One stretch of time during which a member occupied a seat on a shift — the unit of both "where
 * has this member sat?" and "who has sat in this seat?".
 *
 * <p>{@code releasedAt} is null while the member is still sitting there. A transfer closes one
 * period and opens another, so a member who moved desks mid-term shows up as two periods.
 */
public record AllocationPeriodView(
    String allocationId,
    String subscriptionId,
    String memberId,
    String memberName,
    String membershipId,
    String seatId,
    String seatNumber,
    String roomId,
    String roomName,
    String shiftId,
    String shiftName,
    Instant allocatedAt,
    Instant releasedAt,
    boolean current) {}
