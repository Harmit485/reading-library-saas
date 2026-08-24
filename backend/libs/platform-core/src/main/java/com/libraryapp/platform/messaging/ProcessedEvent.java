package com.libraryapp.platform.messaging;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Records that a consumer has handled an event, for idempotency under at-least-once delivery. The
 * unique (eventId, consumer) index means each consumer group processes a given event exactly once,
 * while different consumers each get their own turn. Global (not tenant-scoped) — the eventId is
 * unique across tenants.
 *
 * <p>{@code processedAt} carries a 30-day TTL index — comfortably longer than any plausible Kafka
 * topic retention, so an entry is never needed for de-duplication after the broker itself could no
 * longer redeliver that event. Without this the collection grows forever.
 */
@Document("processed_events")
@CompoundIndex(name = "event_consumer_uq", def = "{'eventId': 1, 'consumer': 1}", unique = true)
public class ProcessedEvent {

  @Id private String id;
  private String eventId;
  private String consumer;

  @Indexed(name = "processedAt_ttl", expireAfter = "30d")
  private Instant processedAt;

  public ProcessedEvent() {}

  public ProcessedEvent(String eventId, String consumer, Instant processedAt) {
    this.eventId = eventId;
    this.consumer = consumer;
    this.processedAt = processedAt;
  }

  public String getId() {
    return id;
  }

  public String getEventId() {
    return eventId;
  }

  public String getConsumer() {
    return consumer;
  }

  public Instant getProcessedAt() {
    return processedAt;
  }
}
