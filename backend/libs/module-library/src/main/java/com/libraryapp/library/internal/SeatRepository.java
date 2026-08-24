package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface SeatRepository extends TenantAwareRepository<Seat> {

  // Derived finder states the tenant explicitly (the base auto-scopes CRUD).
  List<Seat> findByTenantIdAndRoomIdOrderByRowAscColAsc(String tenantId, String roomId);

  // Used to enforce seat-number uniqueness within a room (labels are not
  // covered by the grid-cell unique index).
  List<Seat> findByTenantIdAndRoomIdAndSeatNumber(
      String tenantId, String roomId, String seatNumber);

  long countByTenantIdAndStatus(String tenantId, SeatStatus status);
}
