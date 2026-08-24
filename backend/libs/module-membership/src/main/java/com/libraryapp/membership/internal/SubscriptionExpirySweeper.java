package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Daily sweep that expires past-endDate subscriptions across every tenant so seats free up and the
 * waitlist advances (see SubscriptionLifecycleService#expireOverdue). Also runs once at startup so
 * overdue rows don't linger after downtime.
 */
@Component
public class SubscriptionExpirySweeper {

  private static final Logger log = LoggerFactory.getLogger(SubscriptionExpirySweeper.class);

  private final SubscriptionLifecycleService subscriptions;
  private final MongoTemplate mongoTemplate;

  public SubscriptionExpirySweeper(
      SubscriptionLifecycleService subscriptions, MongoTemplate mongoTemplate) {
    this.subscriptions = subscriptions;
    this.mongoTemplate = mongoTemplate;
  }

  @EventListener(ApplicationReadyEvent.class)
  public void onStartup() {
    sweepAllTenants();
  }

  @Scheduled(cron = "${app.subscription.expiry-cron:0 15 0 * * *}") // 00:15 daily
  public void sweepAllTenants() {
    List<String> tenants =
        mongoTemplate.findDistinct(new Query(), "tenantId", "subscriptions", String.class);
    int total = 0;
    for (String tenant : tenants) {
      try {
        TenantContext.set(tenant);
        total += subscriptions.expireOverdue();
      } catch (Exception e) {
        log.error("Subscription expiry sweep failed for tenant {}", tenant, e);
      } finally {
        TenantContext.clear();
      }
    }
    if (total > 0) {
      log.info("Expired {} overdue subscription(s)", total);
    }
  }
}
