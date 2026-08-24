package com.libraryapp.notifications.config;

import com.libraryapp.events.topic.Topics;
import org.apache.kafka.common.TopicPartition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;

/**
 * Retry + dead-letter policy for all Kafka listeners in this service. On a handler failure the
 * record is retried with exponential backoff; once retries are exhausted it is published to {@code
 * <topic>.DLT} for owner visibility instead of blocking the partition. Spring Boot injects this
 * single {@code CommonErrorHandler} bean into the listener container factory.
 */
@Configuration
public class KafkaConsumerConfig {

  @Bean
  DefaultErrorHandler kafkaErrorHandler(KafkaTemplate<Object, Object> kafkaTemplate) {
    DeadLetterPublishingRecoverer recoverer =
        new DeadLetterPublishingRecoverer(
            kafkaTemplate,
            // Route to "<topic>.DLT"; partition -1 lets Kafka choose (DLT may
            // have a different partition count than the source topic).
            (record, exception) -> new TopicPartition(Topics.deadLetterOf(record.topic()), -1));

    // Up to 3 retries, 1s apart, before the record goes to the DLT.
    FixedBackOff backOff = new FixedBackOff(1_000L, 3L);

    return new DefaultErrorHandler(recoverer, backOff);
  }
}
