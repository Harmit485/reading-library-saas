package com.libraryapp.notifications.consumer;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.events.EventEnvelope;
import com.libraryapp.events.payload.SubscriptionExpiring;
import com.libraryapp.events.topic.Topics;
import java.util.Map;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Expiry-reminder notification. */
@Component
public class SubscriptionEventsConsumer {

  private final ObjectMapper objectMapper;
  private final NotificationHandler handler;

  public SubscriptionEventsConsumer(ObjectMapper objectMapper, NotificationHandler handler) {
    this.objectMapper = objectMapper;
    this.handler = handler;
  }

  @KafkaListener(topics = Topics.SUBSCRIPTION_EVENTS, groupId = "${spring.kafka.consumer.group-id}")
  public void onSubscriptionEvent(String rawEnvelope) throws Exception {
    EventEnvelope<SubscriptionExpiring> env =
        objectMapper.readValue(
            rawEnvelope, new TypeReference<EventEnvelope<SubscriptionExpiring>>() {});
    if (!SubscriptionExpiring.TYPE.equals(env.type())) {
      return;
    }
    SubscriptionExpiring p = env.payload();
    handler.handle(
        env.eventId(),
        env.tenantId(),
        env.type(),
        p.memberId(),
        p.mobile(),
        Map.of(
            "name",
            p.memberName(),
            "plan",
            p.planName(),
            "endDate",
            p.endDate(),
            "daysLeft",
            String.valueOf(p.daysLeft())));
  }
}
