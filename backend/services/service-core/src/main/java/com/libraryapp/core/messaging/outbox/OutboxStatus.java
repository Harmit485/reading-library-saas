package com.libraryapp.core.messaging.outbox;

/** Lifecycle of an {@link OutboxEvent} as {@link OutboxRelay} delivers it to Kafka. */
public enum OutboxStatus {
  PENDING,
  PUBLISHED,
  /** Exhausted {@code app.outbox.max-attempts} — needs manual investigation/replay. */
  FAILED
}
