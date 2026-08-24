package com.libraryapp.platform.config;

import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Resolves the effective field configuration for the current tenant + entity, falling back to
 * seeded defaults, and seeds defaults when a tenant is created.
 */
@Service
public class FieldConfigService {

  private final FieldConfigurationRepository repository;
  private final FieldConfigDefaults defaults;

  public FieldConfigService(FieldConfigurationRepository repository, FieldConfigDefaults defaults) {
    this.repository = repository;
    this.defaults = defaults;
  }

  /** Effective fields for the current tenant's entity form (stored override or defaults). */
  public List<FieldDefinition> resolve(String entity) {
    return repository
        .findByTenantIdAndEntity(TenantContext.require(), entity)
        .map(FieldConfiguration::getFields)
        .orElseGet(() -> defaults.forEntity(entity));
  }

  /**
   * Persist default configurations for a newly created tenant. Runs under the new tenant's context
   * so the tenant-aware repository accepts the writes, then restores the caller's context.
   */
  public void seedDefaultsForTenant(String tenantId) {
    String previous = TenantContext.get();
    try {
      TenantContext.set(tenantId);
      for (String entity : defaults.entities()) {
        if (repository.findByTenantIdAndEntity(tenantId, entity).isEmpty()) {
          repository.save(new FieldConfiguration(entity, defaults.forEntity(entity)));
        }
      }
    } finally {
      if (previous != null) {
        TenantContext.set(previous);
      } else {
        TenantContext.clear();
      }
    }
  }
}
