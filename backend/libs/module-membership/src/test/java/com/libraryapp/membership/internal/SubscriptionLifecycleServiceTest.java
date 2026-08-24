package com.libraryapp.membership.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.lock.DistributedLock;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Focused unit tests for the logic extracted from {@link AllocationService} — the pro-rated refund
 * math in {@link #cancel} and the pause-day clamping in {@link #resume} are exactly the kind of
 * arithmetic that's easy to get subtly wrong during a refactor.
 */
@ExtendWith(MockitoExtension.class)
class SubscriptionLifecycleServiceTest {

  private static final String TENANT = "tenant-1";
  private static final int MAX_PAUSE_DAYS = 30;

  @Mock private SubscriptionRepository subscriptions;
  @Mock private SeatAllocationRepository allocations;
  @Mock private LibraryQuery library;
  @Mock private DistributedLock lock;
  @Mock private WaitlistService waitlist;
  @Mock private AuditService audit;

  private SubscriptionLifecycleService service;

  @BeforeEach
  void setUp() {
    service =
        new SubscriptionLifecycleService(
            subscriptions, allocations, library, lock, waitlist, audit, MAX_PAUSE_DAYS);
    com.libraryapp.platform.tenant.TenantContext.set(TENANT);
  }

  @AfterEach
  void tearDown() {
    com.libraryapp.platform.tenant.TenantContext.clear();
  }

  private Subscription subscription(
      String status,
      LocalDate startDate,
      LocalDate endDate,
      int durationDays,
      BigDecimal price,
      BigDecimal deposit,
      boolean depositRefundable) {
    Subscription sub = new Subscription();
    sub.setStatus(status);
    sub.setStartDate(startDate);
    sub.setEndDate(endDate);
    sub.setDurationDays(durationDays);
    sub.setPrice(price);
    sub.setSecurityDeposit(deposit);
    sub.setSecurityDepositRefundable(depositRefundable);
    return sub;
  }

  @Test
  void cancelOfFutureDatedSubscriptionRefundsInFull() {
    LocalDate today = LocalDate.now();
    LocalDate start = today.plusDays(5);
    Subscription sub =
        subscription(
            Subscription.ACTIVE,
            start,
            start.plusDays(30),
            30,
            new BigDecimal("3000"),
            new BigDecimal("500"),
            true);
    when(subscriptions.findById("sub-1")).thenReturn(Optional.of(sub));
    when(subscriptions.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(allocations.findByTenantIdAndSubscriptionId(TENANT, "sub-1")).thenReturn(Optional.empty());

    BigDecimal refund = service.cancel("sub-1");

    assertThat(refund).isEqualByComparingTo("3500"); // full price + refundable deposit
    assertThat(sub.getStatus()).isEqualTo(Subscription.CANCELLED);
  }

  @Test
  void cancelOfInProgressSubscriptionProratesAndExcludesNonRefundableDeposit() {
    LocalDate today = LocalDate.now();
    LocalDate start = today.minusDays(10);
    Subscription sub =
        subscription(
            Subscription.ACTIVE,
            start,
            start.plusDays(30),
            30,
            new BigDecimal("3000"),
            new BigDecimal("500"),
            false);
    when(subscriptions.findById("sub-2")).thenReturn(Optional.of(sub));
    when(subscriptions.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(allocations.findByTenantIdAndSubscriptionId(TENANT, "sub-2")).thenReturn(Optional.empty());

    BigDecimal refund = service.cancel("sub-2");

    // 20 of 30 days remain: 3000 * 20/30 = 2000; deposit excluded (non-refundable).
    assertThat(refund).isEqualByComparingTo("2000.00");
  }

  @Test
  void cancelOfZeroDurationSubscriptionRefundsOnlyTheDeposit() {
    LocalDate today = LocalDate.now();
    LocalDate start = today.minusDays(1);
    Subscription sub =
        subscription(
            Subscription.ACTIVE,
            start,
            start,
            0,
            new BigDecimal("3000"),
            new BigDecimal("200"),
            true);
    when(subscriptions.findById("sub-3")).thenReturn(Optional.of(sub));
    when(subscriptions.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(allocations.findByTenantIdAndSubscriptionId(TENANT, "sub-3")).thenReturn(Optional.empty());

    BigDecimal refund = service.cancel("sub-3");

    assertThat(refund).isEqualByComparingTo("200");
  }

  @Test
  void cancelOfAlreadyCancelledSubscriptionIsRejected() {
    Subscription sub =
        subscription(
            Subscription.CANCELLED,
            LocalDate.now(),
            LocalDate.now(),
            30,
            BigDecimal.TEN,
            BigDecimal.ZERO,
            true);
    when(subscriptions.findById("sub-4")).thenReturn(Optional.of(sub));

    assertThatThrownBy(() -> service.cancel("sub-4"))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("already cancelled");
  }

  @Test
  void pauseRejectsANonActiveSubscription() {
    Subscription sub =
        subscription(
            Subscription.PAUSED,
            LocalDate.now(),
            LocalDate.now().plusDays(10),
            30,
            BigDecimal.TEN,
            BigDecimal.ZERO,
            true);
    when(subscriptions.findById("sub-5")).thenReturn(Optional.of(sub));

    assertThatThrownBy(() -> service.pause("sub-5"))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("Only an active subscription");
  }

  @Test
  void resumeClampsExtensionToTheRemainingPauseAllowance() {
    LocalDate today = LocalDate.now();
    Subscription sub =
        subscription(
            Subscription.PAUSED,
            today.minusDays(40),
            today.plusDays(20),
            30,
            BigDecimal.TEN,
            BigDecimal.ZERO,
            true);
    sub.setPausedOn(today.minusDays(10)); // paused 10 days ago
    sub.setPausedDays(25); // already used 25 of the 30 allowed pause days
    when(subscriptions.findById("sub-6")).thenReturn(Optional.of(sub));
    when(subscriptions.save(any())).thenAnswer(inv -> inv.getArgument(0));

    Subscription resumed = service.resume("sub-6");

    // Only 5 of the 30-day allowance remains, even though 10 days have elapsed since pausing.
    assertThat(resumed.getPausedDays()).isEqualTo(30);
    assertThat(resumed.getEndDate()).isEqualTo(today.plusDays(25));
    assertThat(resumed.getStatus()).isEqualTo(Subscription.ACTIVE);
    assertThat(resumed.getPausedOn()).isNull();
  }
}
