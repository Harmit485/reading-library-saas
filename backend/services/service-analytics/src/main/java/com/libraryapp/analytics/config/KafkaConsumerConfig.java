package com.libraryapp.analytics.config;

import com.libraryapp.events.topic.Topics;
import org.apache.kafka.common.TopicPartition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;

/**
 * Retry + dead-letter policy for this service's Kafka listeners (see the notification-service
 * equivalent for the rationale).
 */
@Configuration
public class KafkaConsumerConfig {

  @Bean
  DefaultErrorHandler kafkaErrorHandler(KafkaTemplate<Object, Object> kafkaTemplate) {
    DeadLetterPublishingRecoverer recoverer =
        new DeadLetterPublishingRecoverer(
            kafkaTemplate,
            (record, exception) -> new TopicPartition(Topics.deadLetterOf(record.topic()), -1));

    // Up to 3 retries, 1s apart, before the record goes to the DLT.
    FixedBackOff backOff = new FixedBackOff(1_000L, 3L);

    return new DefaultErrorHandler(recoverer, backOff);
  }
}
