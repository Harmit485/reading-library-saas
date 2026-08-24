package com.libraryapp.core.messaging;

import com.libraryapp.core.dashboard.DashboardCache;
import com.libraryapp.core.messaging.outbox.OutboxEvent;
import com.libraryapp.core.messaging.outbox.OutboxEventRepository;
import com.libraryapp.events.DomainEvent;
import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.events.topic.Topics;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Implementation of the {@link DomainEventPublisher} port. Domain modules depend only on the port;
 * this is the one place that knows about the outbox. Rather than calling Kafka synchronously in the
 * request path, it durably records the event via {@link OutboxEventRepository} (a fast, reliable
 * local Mongo insert) and returns — {@code OutboxRelay} delivers it to Kafka on a schedule, so a
 * broker outage or transient producer error is retried instead of silently dropping the event.
 */
@Component
public class KafkaDomainEventPublisher implements DomainEventPublisher {

  private static final Logger log = LoggerFactory.getLogger(KafkaDomainEventPublisher.class);

  private final OutboxEventRepository outbox;
  private final DashboardCache dashboardCache;

  public KafkaDomainEventPublisher(OutboxEventRepository outbox, DashboardCache dashboardCache) {
    this.outbox = outbox;
    this.dashboardCache = dashboardCache;
  }

  @Override
  public void publish(String tenantId, DomainEvent event) {
    String topic = topicFor(event.type());
    String eventId = UUID.randomUUID().toString();
    outbox.save(new OutboxEvent(eventId, tenantId, topic, event.type(), Instant.now(), event));
    log.debug(
        "Queued {} (eventId={}) for tenant {} on {} — outbox relay will deliver",
        event.type(),
        eventId,
        tenantId,
        topic);

    // Every domain event (payment/expense/allocation/subscription/member) changes
    // a dashboard figure, so drop the tenant's cached dashboard immediately — the
    // next fetch recomputes fresh instead of serving stale data until the TTL.
    try {
      dashboardCache.evict(tenantId);
    } catch (Exception e) {
      log.warn("Dashboard cache eviction failed for tenant {}: {}", tenantId, e.getMessage());
    }
  }

  private String topicFor(String eventType) {
    if (eventType.startsWith("member.")) {
      return Topics.MEMBER_EVENTS;
    }
    if (eventType.startsWith("subscription.")) {
      return Topics.SUBSCRIPTION_EVENTS;
    }
    if (eventType.startsWith("seat.")) {
      return Topics.SEAT_EVENTS;
    }
    if (eventType.startsWith("payment.")) {
      return Topics.PAYMENT_EVENTS;
    }
    if (eventType.startsWith("expense.")) {
      return Topics.EXPENSE_EVENTS;
    }
    throw new IllegalArgumentException("No topic mapped for event type: " + eventType);
  }
}
