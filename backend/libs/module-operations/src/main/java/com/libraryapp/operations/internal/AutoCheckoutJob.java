package com.libraryapp.operations.internal;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Closes sessions left open past the operating window (a member who forgot to check out). Runs
 * across all tenants as a system job via {@link MongoTemplate} (a single bulk update, no per-tenant
 * iteration), so it intentionally bypasses the tenant-scoped repository.
 */
@Component
public class AutoCheckoutJob {

  private static final Logger log = LoggerFactory.getLogger(AutoCheckoutJob.class);

  private final MongoTemplate mongoTemplate;
  private final long maxSessionHours;

  public AutoCheckoutJob(
      MongoTemplate mongoTemplate,
      @Value("${app.attendance.max-session-hours:14}") long maxSessionHours) {
    this.mongoTemplate = mongoTemplate;
    this.maxSessionHours = maxSessionHours;
  }

  @Scheduled(fixedDelayString = "${app.attendance.auto-checkout-interval-ms:1800000}")
  public void sweep() {
    Instant cutoff = Instant.now().minus(maxSessionHours, ChronoUnit.HOURS);
    Query query =
        Query.query(Criteria.where("status").is(Attendance.CHECKED_IN).and("checkInAt").lt(cutoff));
    Update update =
        new Update().set("status", Attendance.AUTO_CHECKED_OUT).set("checkOutAt", Instant.now());
    long modified = mongoTemplate.updateMulti(query, update, Attendance.class).getModifiedCount();
    if (modified > 0) {
      log.info("Auto-checked-out {} stale session(s)", modified);
    }
  }
}
