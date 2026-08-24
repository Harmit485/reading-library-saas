package com.libraryapp.analytics.consumer;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.analytics.readmodel.MemberCount;
import com.libraryapp.events.EventEnvelope;
import com.libraryapp.events.payload.MemberRegistered;
import com.libraryapp.events.topic.Topics;
import com.libraryapp.platform.messaging.IdempotencyService;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Maintains the member-count read model. On each registration it atomically {@code $inc}s the
 * tenant's counter (upsert keyed by tenantId). Idempotent via the shared ledger so a redelivered
 * event never double-counts.
 */
@Component
public class MemberEventsConsumer {

  private static final String CONSUMER = "analytics-service";

  private final ObjectMapper objectMapper;
  private final IdempotencyService idempotency;
  private final MongoTemplate mongoTemplate;

  public MemberEventsConsumer(
      ObjectMapper objectMapper, IdempotencyService idempotency, MongoTemplate mongoTemplate) {
    this.objectMapper = objectMapper;
    this.idempotency = idempotency;
    this.mongoTemplate = mongoTemplate;
  }

  @KafkaListener(topics = Topics.MEMBER_EVENTS, groupId = CONSUMER)
  public void onMemberEvent(String rawEnvelope) throws Exception {
    EventEnvelope<MemberRegistered> envelope =
        objectMapper.readValue(
            rawEnvelope, new TypeReference<EventEnvelope<MemberRegistered>>() {});

    if (!MemberRegistered.TYPE.equals(envelope.type())) {
      return;
    }
    if (!idempotency.firstTime(envelope.eventId(), CONSUMER)) {
      return;
    }

    String tenantId = envelope.tenantId();
    mongoTemplate.upsert(
        Query.query(Criteria.where("_id").is(tenantId)),
        new Update().inc("totalMembers", 1).setOnInsert("tenantId", tenantId),
        MemberCount.class);
  }
}
