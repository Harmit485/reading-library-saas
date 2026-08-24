package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface SuccessStoryRepository extends TenantAwareRepository<SuccessStory> {
  List<SuccessStory> findByTenantIdOrderByOrderingAsc(String tenantId);

  List<SuccessStory> findByTenantIdAndPublishedOrderByOrderingAsc(
      String tenantId, boolean published);
}
