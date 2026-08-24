package com.libraryapp.platform.messaging;

import java.time.Instant;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Idempotency guard for Kafka consumers. {@link #firstTime(String, String)} returns true only the
 * first time a given (eventId, consumer) is seen, relying on the unique index to reject duplicates
 * atomically — safe even if two instances process the same record concurrently.
 */
@Service
public class IdempotencyService {

  private final ProcessedEventRepository repository;

  public IdempotencyService(ProcessedEventRepository repository) {
    this.repository = repository;
  }

  /**
   * @return true if this is the first time the consumer handles the event (caller should process
   *     it); false if already handled (skip).
   */
  public boolean firstTime(String eventId, String consumer) {
    try {
      repository.insert(new ProcessedEvent(eventId, consumer, Instant.now()));
      return true;
    } catch (DuplicateKeyException alreadyProcessed) {
      return false;
    }
  }
}
