package com.libraryapp.gateway.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Tunable rate-limit budgets. Every dimension is a token bucket: {@code capacity} is the burst
 * allowance and {@code refillPerSec} the sustained request rate.
 *
 * <p>Three route classes, each with a per-IP and (where a tenant is known) a per-tenant bucket.
 * Auth endpoints are deliberately strict — they are the brute-force surface and legitimate traffic
 * there is a trickle.
 */
@ConfigurationProperties(prefix = "app.ratelimit")
public record RateLimitProperties(
    boolean enabled, Bucket authPerIp, Bucket apiPerIp, Bucket apiPerTenant) {

  public RateLimitProperties {
    // Sensible defaults so the gateway is protected even with no config.
    if (authPerIp == null) authPerIp = new Bucket(10, 0.2); // ~12/min, burst 10
    if (apiPerIp == null) apiPerIp = new Bucket(120, 20); // 20/s sustained, burst 120
    if (apiPerTenant == null) apiPerTenant = new Bucket(600, 150); // 150/s sustained, burst 600
  }

  public record Bucket(double capacity, double refillPerSec) {}
}
