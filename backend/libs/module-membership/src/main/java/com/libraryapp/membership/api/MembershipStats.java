package com.libraryapp.membership.api;

/** Membership KPIs for the owner dashboard. */
public record MembershipStats(
    long activeMembers,
    long activeSubscriptions,
    long newMembersThisMonth,
    long expiring7,
    long expiring30,
    long waitlistCount) {}
