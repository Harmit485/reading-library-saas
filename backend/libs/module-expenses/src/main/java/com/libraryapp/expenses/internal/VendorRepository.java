package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface VendorRepository extends TenantAwareRepository<Vendor> {
  List<Vendor> findByTenantId(String tenantId);
}
