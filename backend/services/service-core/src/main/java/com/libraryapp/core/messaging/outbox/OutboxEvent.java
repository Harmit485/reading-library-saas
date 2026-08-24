package com.libraryapp.core.messaging.outbox;

import com.libraryapp.events.DomainEvent;
import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Durable staging record for a domain event awaiting Kafka delivery. {@link
 * com.libraryapp.core.messaging.KafkaDomainEventPublisher} writes this (a fast, reliable local
 * Mongo insert) instead of calling Kafka synchronously; {@link OutboxRelay} delivers it, retrying
 * on failure instead of silently dropping the event on a broker outage or producer error.
 *
 * <p>Not a full ACID transactional-outbox — this Mongo isn't a replica set, so the domain write and
 * this insert aren't wrapped in one multi-document transaction. The residual gap (a crash between
 * the two single-document writes) is small and, more importantly, recoverable: unlike a lost Kafka
 * send, a lost outbox write would be alongside a lost domain write too, so the operation as a whole
 * never happened — no inconsistency, just the same all-or-nothing behavior a plain Mongo save
 * already has today.
 */
@Document("outbox_events")
@CompoundIndex(name = "status_createdAt", def = "{'status': 1, 'createdAt': 1}")
public class OutboxEvent {

  @Id private String id;
  private String eventId;
  private String tenantId;
  private String topic;
  private String type;
  private Instant occurredAt;
  private DomainEvent payload;
  private OutboxStatus status = OutboxStatus.PENDING;
  private int attempts;
  private String lastError;
  private Instant createdAt = Instant.now();
  private Instant publishedAt;

  public OutboxEvent() {}

  public OutboxEvent(
      String eventId,
      String tenantId,
      String topic,
      String type,
      Instant occurredAt,
      DomainEvent payload) {
    this.eventId = eventId;
    this.tenantId = tenantId;
    this.topic = topic;
    this.type = type;
    this.occurredAt = occurredAt;
    this.payload = payload;
  }

  public String getId() {
    return id;
  }

  public String getEventId() {
    return eventId;
  }

  public String getTenantId() {
    return tenantId;
  }

  public String getTopic() {
    return topic;
  }

  public String getType() {
    return type;
  }

  public Instant getOccurredAt() {
    return occurredAt;
  }

  public DomainEvent getPayload() {
    return payload;
  }

  public OutboxStatus getStatus() {
    return status;
  }

  public void setStatus(OutboxStatus status) {
    this.status = status;
  }

  public int getAttempts() {
    return attempts;
  }

  public void setAttempts(int attempts) {
    this.attempts = attempts;
  }

  public String getLastError() {
    return lastError;
  }

  public void setLastError(String lastError) {
    this.lastError = lastError;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getPublishedAt() {
    return publishedAt;
  }

  public void setPublishedAt(Instant publishedAt) {
    this.publishedAt = publishedAt;
  }
}
