package com.libraryapp.events;

import java.time.Instant;

/**
 * Uniform wrapper around every domain event on the wire. Producers publish an envelope; consumers
 * read it.
 *
 * <ul>
 *   <li>{@code eventId} — globally unique; consumers dedupe on it (idempotency).
 *   <li>{@code tenantId} — the tenant the event belongs to; consumers restore it into TenantContext
 *       before handling. Also the Kafka partition key so a tenant's events stay ordered.
 *   <li>{@code type} — {@link DomainEvent#type()}, for routing/deserialization.
 *   <li>{@code occurredAt} — when the business fact happened.
 *   <li>{@code payload} — the concrete event.
 * </ul>
 *
 * @param <T> concrete payload type
 */
public record EventEnvelope<T extends DomainEvent>(
    String eventId, String tenantId, String type, Instant occurredAt, T payload) {
  public static <T extends DomainEvent> EventEnvelope<T> of(
      String eventId, String tenantId, Instant occurredAt, T payload) {
    return new EventEnvelope<>(eventId, tenantId, payload.type(), occurredAt, payload);
  }
}
