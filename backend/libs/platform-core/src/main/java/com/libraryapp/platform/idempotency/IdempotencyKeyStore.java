package com.libraryapp.platform.idempotency;

import java.time.Duration;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Redis-backed store for {@link Idempotent} replay caching, keyed {@code
 * idem:<tenant>:<path>:<key>} (same {@code prefix:id} colon-namespacing as the rest of the
 * platform's Redis usage). Storing the path in the key means a client reusing the same {@code
 * Idempotency-Key} value across two different endpoints can't collide.
 */
@Component
public class IdempotencyKeyStore {

  private final StringRedisTemplate redis;
  private final Duration ttl;

  public IdempotencyKeyStore(
      StringRedisTemplate redis, @Value("${app.idempotency.ttl-hours:24}") long ttlHours) {
    this.redis = redis;
    this.ttl = Duration.ofHours(ttlHours);
  }

  public record CachedResponse(int status, String body) {}

  public String key(String tenantId, String path, String idempotencyKey) {
    return "idem:" + tenantId + ":" + path + ":" + idempotencyKey;
  }

  public Optional<CachedResponse> find(String key) {
    String raw = redis.opsForValue().get(key);
    if (raw == null) {
      return Optional.empty();
    }
    int sep = raw.indexOf('|');
    return Optional.of(
        new CachedResponse(Integer.parseInt(raw.substring(0, sep)), raw.substring(sep + 1)));
  }

  public void save(String key, int status, String body) {
    redis.opsForValue().set(key, status + "|" + body, ttl);
  }
}
