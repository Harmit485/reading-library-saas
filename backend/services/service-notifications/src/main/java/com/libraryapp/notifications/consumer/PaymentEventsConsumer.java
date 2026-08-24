package com.libraryapp.notifications.consumer;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.events.EventEnvelope;
import com.libraryapp.events.payload.PaymentRecorded;
import com.libraryapp.events.topic.Topics;
import java.util.Map;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Receipt notification on payment. */
@Component
public class PaymentEventsConsumer {

  private final ObjectMapper objectMapper;
  private final NotificationHandler handler;

  public PaymentEventsConsumer(ObjectMapper objectMapper, NotificationHandler handler) {
    this.objectMapper = objectMapper;
    this.handler = handler;
  }

  @KafkaListener(topics = Topics.PAYMENT_EVENTS, groupId = "${spring.kafka.consumer.group-id}")
  public void onPaymentEvent(String rawEnvelope) throws Exception {
    EventEnvelope<PaymentRecorded> env =
        objectMapper.readValue(rawEnvelope, new TypeReference<EventEnvelope<PaymentRecorded>>() {});
    if (!PaymentRecorded.TYPE.equals(env.type())) {
      return;
    }
    PaymentRecorded p = env.payload();
    handler.handle(
        env.eventId(),
        env.tenantId(),
        env.type(),
        p.memberId(),
        p.mobile(),
        Map.of(
            "name",
            p.memberName(),
            "amount",
            p.amount(),
            "mode",
            p.mode(),
            "receipt",
            p.receiptNumber()));
  }
}
