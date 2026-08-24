package com.libraryapp.identity.internal;

import com.libraryapp.platform.tenant.TenantSlugResolver;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/**
 * Maps subdomain slugs to tenant ids for {@code TenantResolutionFilter}. This runs on every
 * subdomain-routed request, so hits are served from a small in-memory cache (60s TTL) — slugs are
 * immutable in practice, the TTL only bounds staleness for newly provisioned tenants. Misses are
 * cached too, so an unknown subdomain can't hammer Mongo.
 */
@Service
public class TenantSlugResolverImpl implements TenantSlugResolver {

  private static final long TTL_MILLIS = 60_000;

  private record CacheEntry(String tenantId, long expiresAt) {}

  private final TenantRepository tenants;
  private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

  public TenantSlugResolverImpl(TenantRepository tenants) {
    this.tenants = tenants;
  }

  @Override
  public Optional<String> tenantIdBySlug(String slug) {
    long now = System.currentTimeMillis();
    CacheEntry cached = cache.get(slug);
    if (cached != null && cached.expiresAt() > now) {
      return Optional.ofNullable(cached.tenantId());
    }
    String tenantId = tenants.findBySlug(slug).map(Tenant::getId).orElse(null);
    cache.put(slug, new CacheEntry(tenantId, now + TTL_MILLIS));
    return Optional.ofNullable(tenantId);
  }
}
