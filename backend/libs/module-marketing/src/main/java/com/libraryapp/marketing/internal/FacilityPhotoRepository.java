package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface FacilityPhotoRepository extends TenantAwareRepository<FacilityPhoto> {
  List<FacilityPhoto> findByTenantIdOrderByOrderingAsc(String tenantId);
}
