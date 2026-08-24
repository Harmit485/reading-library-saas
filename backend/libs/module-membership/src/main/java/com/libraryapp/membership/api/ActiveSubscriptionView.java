package com.libraryapp.membership.api;

/** An active subscription's seat/shift context, used by check-in. */
public record ActiveSubscriptionView(
    String subscriptionId,
    String memberId,
    String roomId,
    String seatId,
    String shiftId,
    String allocationMode) {}
