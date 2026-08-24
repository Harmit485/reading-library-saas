package com.libraryapp.platform.lock;

import com.libraryapp.platform.common.ApiException;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

/**
 * Short-lived distributed lock over Redis (SET NX PX). Used to serialise the check-then-write of
 * seat allocation across instances — the Mongo partial unique index is the durable guarantee; this
 * lock just avoids wasted work and user-facing races. Unlock is a compare-and-delete (Lua) so a
 * caller can only release its own lock, never one that already expired and was re-acquired.
 */
@Service
public class DistributedLock {

  private static final DefaultRedisScript<Long> UNLOCK =
      new DefaultRedisScript<>(
          "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
          Long.class);

  private final StringRedisTemplate redis;

  public DistributedLock(StringRedisTemplate redis) {
    this.redis = redis;
  }

  /**
   * Run {@code action} while holding {@code key}. Throws 409 if the lock is held by someone else.
   * Always releases the lock afterwards.
   */
  public <T> T withLock(String key, Duration ttl, Supplier<T> action) {
    String token = UUID.randomUUID().toString();
    Boolean acquired = redis.opsForValue().setIfAbsent(key, token, ttl);
    if (!Boolean.TRUE.equals(acquired)) {
      throw ApiException.conflict("Resource is busy, please retry");
    }
    try {
      return action.get();
    } finally {
      redis.execute(UNLOCK, List.of(key), token);
    }
  }
}
