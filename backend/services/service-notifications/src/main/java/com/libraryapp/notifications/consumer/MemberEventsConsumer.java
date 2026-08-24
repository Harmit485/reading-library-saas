package com.libraryapp.notifications.consumer;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.events.EventEnvelope;
import com.libraryapp.events.payload.MemberRegistered;
import com.libraryapp.events.topic.Topics;
import java.util.Map;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Welcome message on member registration. */
@Component
public class MemberEventsConsumer {

  private final ObjectMapper objectMapper;
  private final NotificationHandler handler;

  public MemberEventsConsumer(ObjectMapper objectMapper, NotificationHandler handler) {
    this.objectMapper = objectMapper;
    this.handler = handler;
  }

  @KafkaListener(topics = Topics.MEMBER_EVENTS, groupId = "${spring.kafka.consumer.group-id}")
  public void onMemberEvent(String rawEnvelope) throws Exception {
    EventEnvelope<MemberRegistered> env =
        objectMapper.readValue(
            rawEnvelope, new TypeReference<EventEnvelope<MemberRegistered>>() {});
    if (!MemberRegistered.TYPE.equals(env.type())) {
      return;
    }
    MemberRegistered p = env.payload();
    handler.handle(
        env.eventId(),
        env.tenantId(),
        env.type(),
        p.memberId(),
        p.primaryMobile(),
        Map.of("name", p.fullName(), "membershipId", p.membershipId()));
  }
}
