package com.libraryapp.membership.api;

/** An active subscription nearing expiry, for reminder notifications. */
public record ExpiringSubscriptionView(
    String memberId,
    String memberName,
    String mobile,
    String planName,
    String endDate,
    int daysLeft) {}
