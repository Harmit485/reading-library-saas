package com.libraryapp.events.payload;

import com.libraryapp.events.DomainEvent;

/** Emitted by the expiry scanner for subscriptions due in N days (SUBSCRIPTION_EVENTS). */
public record SubscriptionExpiring(
    String memberId,
    String memberName,
    String mobile,
    String planName,
    String endDate,
    int daysLeft)
    implements DomainEvent {
  public static final String TYPE = "subscription.expiring.v1";

  @Override
  public String type() {
    return TYPE;
  }
}
