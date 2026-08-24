package com.libraryapp.notifications.consumer;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.notifications.domain.DeadLetter;
import com.libraryapp.notifications.domain.DeadLetterRepository;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.header.Header;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Consumes every {@code *.DLT} topic and persists the failed event so an owner can see (and act on)
 * delivery failures instead of them vanishing.
 */
@Component
public class DeadLetterConsumer {

  private static final Logger log = LoggerFactory.getLogger(DeadLetterConsumer.class);

  private final DeadLetterRepository deadLetters;
  private final ObjectMapper objectMapper;

  public DeadLetterConsumer(DeadLetterRepository deadLetters, ObjectMapper objectMapper) {
    this.deadLetters = deadLetters;
    this.objectMapper = objectMapper;
  }

  @KafkaListener(topicPattern = ".+\\.DLT", groupId = "notification-dlt")
  public void onDeadLetter(ConsumerRecord<String, String> record) {
    String payload = record.value();
    String tenantId = extractTenant(payload);
    String error = header(record, "kafka_dlt-exception-message");
    deadLetters.save(new DeadLetter(tenantId, record.topic(), payload, error, Instant.now()));
    log.warn("Dead-lettered a {} event for tenant {}", record.topic(), tenantId);
  }

  private String extractTenant(String payload) {
    try {
      JsonNode node = objectMapper.readTree(payload);
      JsonNode tenant = node.get("tenantId");
      return tenant == null ? null : tenant.asText();
    } catch (Exception e) {
      return null;
    }
  }

  private String header(ConsumerRecord<String, String> record, String key) {
    Header h = record.headers().lastHeader(key);
    return h == null ? null : new String(h.value(), StandardCharsets.UTF_8);
  }
}
