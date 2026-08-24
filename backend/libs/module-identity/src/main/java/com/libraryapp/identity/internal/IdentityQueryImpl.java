package com.libraryapp.identity.internal;

import com.libraryapp.identity.api.IdentityQuery;
import com.libraryapp.identity.api.TenantView;
import java.util.Optional;
import org.springframework.stereotype.Service;

/** Implements the identity public API over the tenant repository. */
@Service
public class IdentityQueryImpl implements IdentityQuery {

  private final TenantRepository tenants;

  public IdentityQueryImpl(TenantRepository tenants) {
    this.tenants = tenants;
  }

  @Override
  public Optional<TenantView> tenantBySlug(String slug) {
    return tenants.findBySlug(slug).map(this::toView);
  }

  @Override
  public Optional<TenantView> tenantById(String tenantId) {
    return tenants.findById(tenantId).map(this::toView);
  }

  private TenantView toView(Tenant t) {
    return new TenantView(
        t.getId(), t.getSlug(), t.getName(), t.getLibCode(), t.getStatus(), t.getLogoKey() != null);
  }
}
