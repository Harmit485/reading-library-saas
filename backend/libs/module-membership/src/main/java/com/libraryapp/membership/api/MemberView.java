package com.libraryapp.membership.api;

/** Read-only member projection for other modules (operations, etc.). */
public record MemberView(String id, String membershipId, String fullName, String primaryMobile) {}
