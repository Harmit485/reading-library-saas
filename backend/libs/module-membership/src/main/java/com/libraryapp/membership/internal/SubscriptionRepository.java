package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface SubscriptionRepository extends TenantAwareRepository<Subscription> {

  List<Subscription> findByTenantId(String tenantId);

  List<Subscription> findByTenantIdAndMemberId(String tenantId, String memberId);

  List<Subscription> findByTenantIdAndStatus(String tenantId, String status);
}
