package com.libraryapp.events.topic;

/**
 * Kafka topic names — the single source of truth shared by producers and consumers. Grouped by
 * aggregate so a tenant's related events land on the same topic and partition (keyed by tenantId)
 * to preserve ordering.
 *
 * <p>Dead letters use the {@code <topic>.DLT} convention; a consumer that exhausts its retries
 * routes the record there for owner visibility.
 */
public final class Topics {

  private Topics() {}

  public static final String MEMBER_EVENTS = "member-events";
  public static final String SUBSCRIPTION_EVENTS = "subscription-events";
  public static final String SEAT_EVENTS = "seat-events";
  public static final String PAYMENT_EVENTS = "payment-events";
  public static final String EXPENSE_EVENTS = "expense-events";

  /** Dead-letter topic suffix. e.g. {@code member-events.DLT}. */
  public static final String DLT_SUFFIX = ".DLT";

  public static String deadLetterOf(String topic) {
    return topic + DLT_SUFFIX;
  }
}
