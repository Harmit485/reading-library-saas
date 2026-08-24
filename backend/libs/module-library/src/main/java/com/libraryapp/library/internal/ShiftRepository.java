package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface ShiftRepository extends TenantAwareRepository<Shift> {

  List<Shift> findByTenantIdOrderByStartMinuteAsc(String tenantId);
}
