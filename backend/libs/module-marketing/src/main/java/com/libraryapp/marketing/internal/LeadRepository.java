package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface LeadRepository extends TenantAwareRepository<Lead> {
  List<Lead> findByTenantId(String tenantId);
}
