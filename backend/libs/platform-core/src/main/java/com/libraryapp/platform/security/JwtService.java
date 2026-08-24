package com.libraryapp.platform.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import javax.crypto.SecretKey;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Service;

/**
 * Signs and verifies JWTs (HS256). Access tokens carry the tenant and the user's authorities so the
 * gateway and services can authorize statelessly. Refresh tokens are opaque-ish (minimal claims)
 * and are additionally tracked in Redis for revocation (added with the refresh endpoint).
 */
@Service
@EnableConfigurationProperties(AppSecurityProperties.class)
public class JwtService {

  public static final String CLAIM_TENANT = "tenant_id";
  public static final String CLAIM_AUTHORITIES = "authorities";
  public static final String CLAIM_TOKEN_TYPE = "token_type";
  public static final String TYPE_ACCESS = "access";
  public static final String TYPE_REFRESH = "refresh";

  private final SecretKey key;
  private final long accessTtlMinutes;
  private final long refreshTtlDays;

  public JwtService(AppSecurityProperties props) {
    this.key = Keys.hmacShaKeyFor(props.secret().getBytes(StandardCharsets.UTF_8));
    this.accessTtlMinutes = props.accessTtlMinutes();
    this.refreshTtlDays = props.refreshTtlDays();
  }

  public String issueAccessToken(String userId, String tenantId, Collection<String> authorities) {
    Instant now = Instant.now();
    var builder =
        Jwts.builder()
            .subject(userId)
            .claim(CLAIM_AUTHORITIES, List.copyOf(authorities))
            .claim(CLAIM_TOKEN_TYPE, TYPE_ACCESS)
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plus(accessTtlMinutes, ChronoUnit.MINUTES)));
    if (tenantId != null) {
      builder.claim(CLAIM_TENANT, tenantId);
    }
    return builder.signWith(key).compact();
  }

  public String issueRefreshToken(String userId, String tenantId) {
    Instant now = Instant.now();
    var builder =
        Jwts.builder()
            .subject(userId)
            .claim(CLAIM_TOKEN_TYPE, TYPE_REFRESH)
            .issuedAt(Date.from(now))
            .expiration(Date.from(now.plus(refreshTtlDays, ChronoUnit.DAYS)));
    if (tenantId != null) {
      builder.claim(CLAIM_TENANT, tenantId);
    }
    return builder.signWith(key).compact();
  }

  /** Verify signature + expiry and return the parsed claims. Throws on invalid tokens. */
  public Jws<Claims> parse(String token) {
    return Jwts.parser().verifyWith(key).build().parseSignedClaims(token);
  }
}
