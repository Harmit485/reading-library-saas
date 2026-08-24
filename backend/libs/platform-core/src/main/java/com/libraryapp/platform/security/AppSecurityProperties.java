package com.libraryapp.platform.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Binds {@code app.security.jwt.*}. Constructor binding with sane fallbacks so a missing TTL
 * doesn't produce a zero-lifetime token.
 */
@ConfigurationProperties(prefix = "app.security.jwt")
public record AppSecurityProperties(String secret, long accessTtlMinutes, long refreshTtlDays) {
  public AppSecurityProperties {
    if (accessTtlMinutes <= 0) {
      accessTtlMinutes = 15;
    }
    if (refreshTtlDays <= 0) {
      refreshTtlDays = 30;
    }
  }
}
