package com.libraryapp.events;

/**
 * Marker for every cross-service domain event payload. Implementations are immutable records living
 * in {@code com.libraryapp.events.payload}.
 *
 * <p>{@link #type()} is the stable, versioned event name (e.g. {@code "member.registered.v1"}) used
 * for routing and idempotency. Never rename an existing value — add a new {@code .v2} instead.
 */
public interface DomainEvent {

  String type();
}
