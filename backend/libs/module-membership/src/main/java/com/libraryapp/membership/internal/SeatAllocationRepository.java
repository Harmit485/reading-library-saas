package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import java.util.Optional;

public interface SeatAllocationRepository extends TenantAwareRepository<SeatAllocation> {

  List<SeatAllocation> findByTenantIdAndSeatIdAndStatus(
      String tenantId, String seatId, String status);

  List<SeatAllocation> findByTenantIdAndRoomIdAndStatus(
      String tenantId, String roomId, String status);

  List<SeatAllocation> findByTenantIdAndStatus(String tenantId, String status);

  Optional<SeatAllocation> findByTenantIdAndSubscriptionId(String tenantId, String subscriptionId);

  /** Every stint a member has had, current and past — the occupancy ledger read one way. */
  List<SeatAllocation> findByTenantIdAndMemberId(String tenantId, String memberId);

  /** Everyone who has ever sat in a seat — the same ledger read the other way. */
  List<SeatAllocation> findByTenantIdAndSeatId(String tenantId, String seatId);
}
