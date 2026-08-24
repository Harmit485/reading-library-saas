package com.libraryapp.core;

import io.mongock.runner.springboot.EnableMongock;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * The transactional core service. Component scanning is rooted at {@code com.libraryapp} so every
 * wired domain module's beans (identity, library, membership, operations, billing, expenses,
 * marketing) plus platform-core infrastructure are discovered. Publishes domain events to Kafka;
 * notification/analytics services consume them.
 *
 * <p>{@code @EnableMongock} runs versioned schema/index migrations (com.libraryapp.core.migration)
 * once at startup, tracked in mongockChangeLog.
 */
@EnableMongock
@SpringBootApplication(scanBasePackages = "com.libraryapp")
public class CoreServiceApplication {

  public static void main(String[] args) {
    SpringApplication.run(CoreServiceApplication.class, args);
  }
}
