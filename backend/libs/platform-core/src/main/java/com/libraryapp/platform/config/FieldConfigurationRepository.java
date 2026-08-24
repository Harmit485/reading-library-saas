package com.libraryapp.platform.config;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.Optional;

/**
 * Repository for tenant field configurations. The derived finder includes {@code tenantId}
 * explicitly (passed from {@code TenantContext}) — the tenant-aware base auto-scopes CRUD, but
 * derived queries state the tenant so the intent is visible and enforceable.
 */
public interface FieldConfigurationRepository extends TenantAwareRepository<FieldConfiguration> {

  Optional<FieldConfiguration> findByTenantIdAndEntity(String tenantId, String entity);
}
