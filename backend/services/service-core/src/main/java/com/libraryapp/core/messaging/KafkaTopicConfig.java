package com.libraryapp.core.messaging;

import com.libraryapp.events.topic.Topics;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

/**
 * Declares the domain-event topics explicitly (rather than relying on broker auto-creation) so
 * partition counts are intentional. Multiple partitions allow parallel consumption; ordering is
 * preserved per tenant because events are keyed by {@code tenantId}.
 */
@Configuration
public class KafkaTopicConfig {

  private static final int PARTITIONS = 3;

  private final short replicas;

  public KafkaTopicConfig(@Value("${app.kafka.topic-replicas:1}") short replicas) {
    this.replicas = replicas;
  }

  @Bean
  NewTopic memberEvents() {
    return TopicBuilder.name(Topics.MEMBER_EVENTS)
        .partitions(PARTITIONS)
        .replicas(replicas)
        .build();
  }

  @Bean
  NewTopic subscriptionEvents() {
    return TopicBuilder.name(Topics.SUBSCRIPTION_EVENTS)
        .partitions(PARTITIONS)
        .replicas(replicas)
        .build();
  }

  @Bean
  NewTopic paymentEvents() {
    return TopicBuilder.name(Topics.PAYMENT_EVENTS)
        .partitions(PARTITIONS)
        .replicas(replicas)
        .build();
  }

  @Bean
  NewTopic seatEvents() {
    return TopicBuilder.name(Topics.SEAT_EVENTS).partitions(PARTITIONS).replicas(replicas).build();
  }

  @Bean
  NewTopic expenseEvents() {
    return TopicBuilder.name(Topics.EXPENSE_EVENTS)
        .partitions(PARTITIONS)
        .replicas(replicas)
        .build();
  }
}
