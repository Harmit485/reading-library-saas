package com.libraryapp.core.reminder;

import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.events.payload.SubscriptionExpiring;
import com.libraryapp.membership.api.ExpiringSubscriptionView;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Publishes {@code subscription.expiring} events for subscriptions due within a week; the
 * notification service turns them into reminders. Runs daily across all tenants, and can be
 * triggered manually per tenant.
 */
@Service
public class ExpiryReminderService {

  private static final Logger log = LoggerFactory.getLogger(ExpiryReminderService.class);
  private static final int WINDOW_DAYS = 7;

  private final MembershipQuery membership;
  private final DomainEventPublisher events;

  public ExpiryReminderService(MembershipQuery membership, DomainEventPublisher events) {
    this.membership = membership;
    this.events = events;
  }

  public int runForCurrentTenant() {
    String tenant = TenantContext.require();
    List<ExpiringSubscriptionView> expiring = membership.expiringSubscriptions(WINDOW_DAYS);
    for (ExpiringSubscriptionView e : expiring) {
      events.publish(
          tenant,
          new SubscriptionExpiring(
              e.memberId(), e.memberName(), e.mobile(), e.planName(), e.endDate(), e.daysLeft()));
    }
    return expiring.size();
  }

  @Scheduled(cron = "${app.reminder.cron:0 0 9 * * *}") // 09:00 daily
  public void sweepAllTenants() {
    List<String> tenants = membership.tenantsWithSubscriptions();
    int total = 0;
    for (String tenant : tenants) {
      try {
        TenantContext.set(tenant);
        total += runForCurrentTenant();
      } catch (Exception e) {
        log.error("Expiry reminder sweep failed for tenant {}", tenant, e);
      } finally {
        TenantContext.clear();
      }
    }
    if (total > 0) {
      log.info("Published {} expiry reminder(s)", total);
    }
  }
}
