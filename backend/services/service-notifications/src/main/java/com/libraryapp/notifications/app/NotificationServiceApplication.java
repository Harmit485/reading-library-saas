package com.libraryapp.notifications.app;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Notification service. Consumes domain events from Kafka and delivers them via channel adapters,
 * with retry-with-backoff, a dead-letter topic, and consumer idempotency. Scans platform-core (for
 * tenancy/logging), the events contract, and its own packages.
 */
@SpringBootApplication(
    scanBasePackages = {"com.libraryapp.platform", "com.libraryapp.notifications"})
public class NotificationServiceApplication {

  public static void main(String[] args) {
    SpringApplication.run(NotificationServiceApplication.class, args);
  }
}
