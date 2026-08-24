package com.libraryapp.events.payload;

import com.libraryapp.events.DomainEvent;

/**
 * Emitted by service-core when a member finishes registration. Consumed by service-notifications
 * (welcome message) and service-analytics (new-member rollup). Sent on {@link
 * com.libraryapp.events.topic.Topics#MEMBER_EVENTS}.
 */
public record MemberRegistered(
    String memberId, String membershipId, String fullName, String primaryMobile)
    implements DomainEvent {

  public static final String TYPE = "member.registered.v1";

  @Override
  public String type() {
    return TYPE;
  }
}
