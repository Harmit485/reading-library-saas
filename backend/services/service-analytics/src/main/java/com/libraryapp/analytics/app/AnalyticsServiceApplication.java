package com.libraryapp.analytics.app;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Analytics service — the CQRS read side. Consumes domain events and maintains pre-aggregated read
 * models (dashboard collections) in its own MongoDB, and serves fast dashboard/report queries
 * without touching the write database. (Redis is on the classpath only because it scans
 * platform-core's {@code DistributedLock} bean — this service has no locking need of its own and
 * does not cache anything in Redis.)
 */
@SpringBootApplication(scanBasePackages = {"com.libraryapp.platform", "com.libraryapp.analytics"})
public class AnalyticsServiceApplication {

  public static void main(String[] args) {
    SpringApplication.run(AnalyticsServiceApplication.class, args);
  }
}
