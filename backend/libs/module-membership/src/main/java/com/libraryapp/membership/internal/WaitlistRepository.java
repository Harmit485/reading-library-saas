package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface WaitlistRepository extends TenantAwareRepository<WaitlistEntry> {

  List<WaitlistEntry> findByTenantIdAndRoomIdAndShiftIdAndStatusOrderByCreatedAtAsc(
      String tenantId, String roomId, String shiftId, String status);

  long countByTenantIdAndStatus(String tenantId, String status);

  List<WaitlistEntry> findByTenantIdAndStatusIn(String tenantId, List<String> statuses);
}
