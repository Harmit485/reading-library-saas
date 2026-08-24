package com.libraryapp.notifications.channel;

/**
 * A rendered notification ready to deliver. {@code recipientContact} is a mobile or email; {@code
 * recipientMemberId} links it to the member for the in-app inbox.
 */
public record Notification(
    String tenantId,
    String eventType,
    String recipientMemberId,
    String recipientContact,
    String title,
    String body) {}
