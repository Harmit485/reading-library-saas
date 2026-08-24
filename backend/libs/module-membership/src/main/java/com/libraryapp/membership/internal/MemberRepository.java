package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import java.util.Optional;

/**
 * Tenant-scoped member repository. CRUD is auto-scoped to the current tenant by the tenant-aware
 * base; the derived finders below state the tenant explicitly.
 */
public interface MemberRepository extends TenantAwareRepository<Member> {

  Optional<Member> findByTenantIdAndMembershipId(String tenantId, String membershipId);

  List<Member> findByTenantIdAndPrimaryMobile(String tenantId, String primaryMobile);

  List<Member> findByTenantIdAndFullNameContainingIgnoreCase(String tenantId, String namePart);
}
