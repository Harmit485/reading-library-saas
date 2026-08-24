package com.libraryapp.identity.api;

import java.util.Optional;

/** PUBLIC read API of identity — resolve a tenant (e.g. by public slug). */
public interface IdentityQuery {

  Optional<TenantView> tenantBySlug(String slug);

  Optional<TenantView> tenantById(String tenantId);
}
