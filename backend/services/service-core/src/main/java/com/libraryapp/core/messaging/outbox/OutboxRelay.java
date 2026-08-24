package com.libraryapp.core.messaging.outbox;

import com.libraryapp.events.DomainEvent;
import com.libraryapp.events.EventEnvelope;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Polls {@link OutboxStatus#PENDING} events and delivers them to Kafka, so a broker outage or
 * transient producer error is retried instead of silently losing the event. Runs across every
 * tenant — each event carries its own {@code tenantId}, restored by consumers the same way as any
 * other Kafka delivery.
 *
 * <p>Marks {@code PUBLISHED} only after the Kafka send acknowledges, so a crash between the ack and
 * that write redelivers the event on the next poll — consistent with the system's existing
 * at-least-once delivery + consumer-side {@code eventId} dedup (see {@code IdempotencyService}).
 */
@Component
public class OutboxRelay {

  private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

  private final OutboxEventRepository outbox;
  private final KafkaTemplate<String, Object> kafkaTemplate;
  private final int batchSize;
  private final int maxAttempts;
  private final Duration sendTimeout;

  public OutboxRelay(
      OutboxEventRepository outbox,
      KafkaTemplate<String, Object> kafkaTemplate,
      @Value("${app.outbox.batch-size:200}") int batchSize,
      @Value("${app.outbox.max-attempts:10}") int maxAttempts,
      @Value("${app.outbox.send-timeout-seconds:5}") long sendTimeoutSeconds) {
    this.outbox = outbox;
    this.kafkaTemplate = kafkaTemplate;
    this.batchSize = batchSize;
    this.maxAttempts = maxAttempts;
    this.sendTimeout = Duration.ofSeconds(sendTimeoutSeconds);
  }

  @Scheduled(fixedDelayString = "${app.outbox.poll-interval-ms:2000}")
  public void relay() {
    List<OutboxEvent> pending =
        outbox.findByStatusOrderByCreatedAtAsc(OutboxStatus.PENDING, PageRequest.of(0, batchSize));
    for (OutboxEvent event : pending) {
      deliver(event);
    }
  }

  private void deliver(OutboxEvent event) {
    EventEnvelope<DomainEvent> envelope =
        EventEnvelope.of(
            event.getEventId(), event.getTenantId(), event.getOccurredAt(), event.getPayload());
    try {
      kafkaTemplate
          .send(event.getTopic(), event.getTenantId(), envelope)
          .get(sendTimeout.toMillis(), TimeUnit.MILLISECONDS);
      event.setStatus(OutboxStatus.PUBLISHED);
      event.setPublishedAt(Instant.now());
      event.setLastError(null);
      outbox.save(event);
      log.debug(
          "Relayed {} (eventId={}, tenant={}) to {}",
          event.getType(),
          event.getEventId(),
          event.getTenantId(),
          event.getTopic());
    } catch (InterruptedException ie) {
      Thread.currentThread().interrupt();
      log.error("Outbox relay interrupted for eventId={}", event.getEventId(), ie);
    } catch (Exception ex) {
      event.setAttempts(event.getAttempts() + 1);
      event.setLastError(ex.getMessage());
      if (event.getAttempts() >= maxAttempts) {
        event.setStatus(OutboxStatus.FAILED);
        log.error(
            "Giving up on outbox event after {} attempts — eventId={} tenant={} type={} topic={}."
                + " Needs manual investigation/replay.",
            event.getAttempts(),
            event.getEventId(),
            event.getTenantId(),
            event.getType(),
            event.getTopic(),
            ex);
      } else {
        log.error(
            "Outbox relay attempt {} failed — eventId={} tenant={} type={} topic={}: {}",
            event.getAttempts(),
            event.getEventId(),
            event.getTenantId(),
            event.getType(),
            event.getTopic(),
            ex.getMessage());
      }
      outbox.save(event);
    }
  }
}
