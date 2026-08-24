package com.libraryapp.membership.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.libraryapp.events.DomainEventPublisher;
import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.PlanView;
import com.libraryapp.library.api.RoomView;
import com.libraryapp.library.api.SeatView;
import com.libraryapp.library.api.ShiftView;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.lock.DistributedLock;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Focused unit tests for the seat-lock allocation logic that stayed on {@link AllocationService}
 * after {@link SubscriptionLifecycleService} was split out: gender-policy enforcement and the
 * shift-overlap conflict check.
 */
@ExtendWith(MockitoExtension.class)
class AllocationServiceTest {

  private static final String TENANT = "tenant-1";

  @Mock private SeatAllocationRepository allocations;
  @Mock private SubscriptionRepository subscriptions;
  @Mock private MemberRepository members;
  @Mock private LibraryQuery library;
  @Mock private DistributedLock lock;
  @Mock private DomainEventPublisher events;

  private AllocationService service;

  @BeforeEach
  void setUp() {
    service = new AllocationService(allocations, subscriptions, members, library, lock, events);
    TenantContext.set(TENANT);
  }

  @AfterEach
  void tearDown() {
    TenantContext.clear();
  }

  private Member memberWithGender(String gender) {
    Member member = new Member();
    member.setId("member-1");
    member.setFullName("Test Member");
    member.setCustomFields(gender == null ? Map.of() : Map.of("gender", gender));
    return member;
  }

  private PlanView plan() {
    return new PlanView(
        "plan-1",
        "Plan A",
        "room-1",
        "shift-1",
        "FULL_TIME",
        30,
        new BigDecimal("1000"),
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        true);
  }

  private SeatView activeSeat() {
    return new SeatView("seat-1", "room-1", 0, 0, "A1", SeatView.STATUS_ACTIVE);
  }

  private ShiftView shift(int start, int end) {
    return new ShiftView("shift-1", "Morning", start, end);
  }

  @Test
  void ladiesOnlyRoomRejectsAMaleMember() {
    when(members.findById("member-1")).thenReturn(Optional.of(memberWithGender("MALE")));
    when(library.plan("plan-1")).thenReturn(Optional.of(plan()));
    when(library.seat("seat-1")).thenReturn(Optional.of(activeSeat()));
    when(library.room("room-1"))
        .thenReturn(
            Optional.of(
                new RoomView("room-1", "Room 1", RoomView.GENDER_POLICY_LADIES, "FULL_TIME")));
    when(library.shift("shift-1")).thenReturn(Optional.of(shift(0, 600)));

    assertThatThrownBy(() -> service.allocate("member-1", "plan-1", "seat-1", null))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("reserved for ladies");
  }

  @Test
  void gentsOnlyRoomRejectsAFemaleMember() {
    when(members.findById("member-1")).thenReturn(Optional.of(memberWithGender("FEMALE")));
    when(library.plan("plan-1")).thenReturn(Optional.of(plan()));
    when(library.seat("seat-1")).thenReturn(Optional.of(activeSeat()));
    when(library.room("room-1"))
        .thenReturn(
            Optional.of(
                new RoomView("room-1", "Room 1", RoomView.GENDER_POLICY_GENTS, "FULL_TIME")));
    when(library.shift("shift-1")).thenReturn(Optional.of(shift(0, 600)));

    assertThatThrownBy(() -> service.allocate("member-1", "plan-1", "seat-1", null))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("reserved for gents");
  }

  @Test
  void anyGenderRoomAllocatesRegardlessOfGender() {
    when(members.findById("member-1")).thenReturn(Optional.of(memberWithGender(null)));
    when(library.plan("plan-1")).thenReturn(Optional.of(plan()));
    when(library.seat("seat-1")).thenReturn(Optional.of(activeSeat()));
    when(library.room("room-1"))
        .thenReturn(
            Optional.of(new RoomView("room-1", "Room 1", RoomView.GENDER_POLICY_ANY, "FULL_TIME")));
    when(library.shift("shift-1")).thenReturn(Optional.of(shift(0, 600)));
    when(allocations.findByTenantIdAndSeatIdAndStatus(TENANT, "seat-1", SeatAllocation.ACTIVE))
        .thenReturn(List.of());
    when(allocations.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(subscriptions.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(lock.withLock(anyString(), any(Duration.class), any()))
        .thenAnswer(inv -> ((Supplier<?>) inv.getArgument(2)).get());

    Subscription result = service.allocate("member-1", "plan-1", "seat-1", null);

    assertThat(result.getMemberId()).isEqualTo("member-1");
    assertThat(result.getSeatId()).isEqualTo("seat-1");
    assertThat(result.getPrice()).isEqualByComparingTo("1000");
  }

  @Test
  void rejectsAllocationWhenSeatIsTakenForAnOverlappingShift() {
    when(members.findById("member-1")).thenReturn(Optional.of(memberWithGender(null)));
    when(library.plan("plan-1")).thenReturn(Optional.of(plan()));
    when(library.seat("seat-1")).thenReturn(Optional.of(activeSeat()));
    when(library.room("room-1"))
        .thenReturn(
            Optional.of(new RoomView("room-1", "Room 1", RoomView.GENDER_POLICY_ANY, "FULL_TIME")));
    when(library.shift("shift-1")).thenReturn(Optional.of(shift(0, 600)));
    when(lock.withLock(anyString(), any(Duration.class), any()))
        .thenAnswer(inv -> ((Supplier<?>) inv.getArgument(2)).get());

    SeatAllocation existing = new SeatAllocation("seat-1", "shift-existing", "room-1", "member-2");
    when(allocations.findByTenantIdAndSeatIdAndStatus(TENANT, "seat-1", SeatAllocation.ACTIVE))
        .thenReturn(List.of(existing));
    // The existing allocation's shift overlaps the requested plan shift (300-900 vs 0-600).
    when(library.shift("shift-existing"))
        .thenReturn(Optional.of(new ShiftView("shift-existing", "Evening", 300, 900)));

    assertThatThrownBy(() -> service.allocate("member-1", "plan-1", "seat-1", null))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("overlapping shift");
  }
}
