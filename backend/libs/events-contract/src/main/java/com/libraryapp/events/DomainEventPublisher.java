package com.libraryapp.events;

/**
 * Port through which domain modules publish events without knowing about Kafka. The implementation
 * ({@code KafkaDomainEventPublisher}) lives in service-core; domain modules depend only on this
 * interface.
 *
 * <p>This is the seam that keeps the transactional core decoupled from the messaging infrastructure
 * — swap Kafka for anything else by replacing the single implementing bean.
 */
public interface DomainEventPublisher {

  /**
   * Publish an event for a tenant. The implementation wraps it in an {@link EventEnvelope}, keys
   * the Kafka record by {@code tenantId}, and routes it to the topic for the event's aggregate.
   */
  void publish(String tenantId, DomainEvent event);
}
