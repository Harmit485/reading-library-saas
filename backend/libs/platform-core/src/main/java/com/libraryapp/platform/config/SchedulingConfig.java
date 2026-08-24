package com.libraryapp.platform.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Enables {@code @Scheduled} for every service that scans platform-core — a cross-cutting concern,
 * not owned by any one domain module. Used by module-membership's SubscriptionExpirySweeper,
 * module-expenses's RecurringExpenseService, module-operations's auto-checkout sweep, and
 * service-core's ExpiryReminderService.
 */
@Configuration
@EnableScheduling
public class SchedulingConfig {}
