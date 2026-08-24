package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface PlanRepository extends TenantAwareRepository<Plan> {

  List<Plan> findByTenantId(String tenantId);
}
