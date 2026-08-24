package com.libraryapp.gateway.ratelimit;

import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;
import reactor.core.publisher.Mono;

/**
 * Runs the atomic token-bucket Lua script against Redis. Keeping the whole decision in one script
 * means the read-modify-write is race-free across every gateway instance sharing the same Redis.
 */
@Component
public class RateLimiter {

  @SuppressWarnings("unchecked")
  private static final RedisScript<List> SCRIPT =
      RedisScript.of(new ClassPathResource("scripts/token-bucket.lua"), List.class);

  private final ReactiveStringRedisTemplate redis;

  public RateLimiter(ReactiveStringRedisTemplate redis) {
    this.redis = redis;
  }

  /** Result of a single bucket check. */
  public record Decision(boolean allowed, long remaining, long retryAfterSeconds) {}

  /**
   * Take one token from {@code key}'s bucket. Fails open (allows the request) if Redis is
   * unreachable — a rate limiter must never become an outage.
   */
  public Mono<Decision> tryConsume(String key, RateLimitProperties.Bucket bucket) {
    List<String> args =
        List.of(
            String.valueOf(bucket.capacity()),
            String.valueOf(bucket.refillPerSec()),
            String.valueOf(System.currentTimeMillis()),
            "1");
    return redis
        .execute(SCRIPT, List.of(key), args)
        .single()
        .map(
            raw -> {
              List<?> r = (List<?>) raw;
              long allowed = ((Number) r.get(0)).longValue();
              long remaining = ((Number) r.get(1)).longValue();
              long retryAfter = ((Number) r.get(2)).longValue();
              return new Decision(allowed == 1, remaining, retryAfter);
            })
        .onErrorReturn(new Decision(true, -1, 0));
  }
}
