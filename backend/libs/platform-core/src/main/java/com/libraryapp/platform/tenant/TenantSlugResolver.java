package com.libraryapp.platform.tenant;

import java.util.Optional;

/**
 * Port for mapping a tenant slug (the subdomain label in {@code <slug>.libraryapp.com}) to the
 * tenant id that every document and the JWT carry. Implemented by the identity module, which owns
 * the tenants collection — platform-core stays domain-free. Absent in services that don't wire
 * identity (notifications/analytics), where subdomain resolution simply doesn't apply.
 */
public interface TenantSlugResolver {

  Optional<String> tenantIdBySlug(String slug);
}
