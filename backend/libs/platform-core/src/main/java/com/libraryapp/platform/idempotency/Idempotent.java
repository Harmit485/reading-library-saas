package com.libraryapp.platform.idempotency;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a write endpoint as replay-safe: a caller that resends the same request with the same
 * {@code Idempotency-Key} header gets back the original response instead of re-executing the
 * handler — e.g. a reception clerk's flaky connection retries a payment POST and it must not record
 * the payment twice. Opt-in per caller: requests without the header run normally, uncached.
 *
 * <p>Best-effort, not a lock: two requests carrying the same key that arrive concurrently (before
 * the first response is cached) can both execute. Given this system's traffic (a reception desk,
 * not a high-throughput payment gateway), that residual race is an acceptable tradeoff against the
 * complexity of an in-flight lock.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Idempotent {}
