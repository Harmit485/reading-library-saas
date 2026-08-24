package com.libraryapp.core.dashboard;

import java.time.Duration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Redis-backed cache for the default (current-month) dashboard, keyed per tenant.
 *
 * <p>Deliberately depends on nothing but {@link StringRedisTemplate}: the domain- event publisher
 * evicts through this component after every write, and if the publisher depended on {@code
 * DashboardService} instead it would form a bean cycle (publisher → dashboard → billing query →
 * payment service → publisher).
 */
@Component
public class DashboardCache {

  private final StringRedisTemplate redis;

  public DashboardCache(StringRedisTemplate redis) {
    this.redis = redis;
  }

  public String read(String tenantId) {
    return redis.opsForValue().get(key(tenantId));
  }

  public void write(String tenantId, String json, Duration ttl) {
    redis.opsForValue().set(key(tenantId), json, ttl);
  }

  /** Drop a tenant's cached dashboard so the next read recomputes fresh. */
  public void evict(String tenantId) {
    if (tenantId != null) {
      redis.delete(key(tenantId));
    }
  }

  private String key(String tenantId) {
    return "dash:" + tenantId;
  }
}
