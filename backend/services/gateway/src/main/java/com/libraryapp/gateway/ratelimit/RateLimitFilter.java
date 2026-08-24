package com.libraryapp.gateway.ratelimit;

import com.libraryapp.gateway.filter.AuthHeaders;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Per-IP and per-tenant token-bucket rate limiting at the edge, backed by Redis.
 *
 * <p>Runs before {@link com.libraryapp.gateway.filter.JwtEdgeFilter} so that even unauthenticated
 * floods (the brute-force case) are throttled. The client IP is always limited; when a valid tenant
 * is present in the JWT its own, more generous bucket is checked too — a single noisy tenant can't
 * starve others, and a single IP can't starve a tenant. Auth routes get a much stricter per-IP
 * budget.
 */
@Component
@EnableConfigurationProperties(RateLimitProperties.class)
public class RateLimitFilter implements GlobalFilter, Ordered {

  private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

  private final RateLimiter limiter;
  private final RateLimitProperties props;
  private final SecretKey key;

  public RateLimitFilter(
      RateLimiter limiter,
      RateLimitProperties props,
      @Value("${app.security.jwt.secret}") String secret) {
    this.limiter = limiter;
    this.props = props;
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    if (!props.enabled()) {
      return chain.filter(exchange);
    }

    ServerHttpRequest request = exchange.getRequest();
    String path = request.getPath().value();
    // Never throttle the platform's own health/metrics scraping.
    if (path.startsWith("/actuator")) {
      return chain.filter(exchange);
    }

    boolean authRoute = path.startsWith("/api/auth");
    String ip = clientIp(request);
    String tenant = authRoute ? null : tenantFromJwt(request);

    RateLimitProperties.Bucket ipBucket = authRoute ? props.authPerIp() : props.apiPerIp();
    String routeClass = authRoute ? "auth" : "api";
    String ipKey = "rl:ip:" + routeClass + ":" + ip;

    Mono<RateLimiter.Decision> ipCheck = limiter.tryConsume(ipKey, ipBucket);

    // Only add a tenant dimension when we actually know the tenant.
    Mono<RateLimiter.Decision> tenantCheck =
        tenant == null
            ? Mono.just(new RateLimiter.Decision(true, -1, 0))
            : limiter.tryConsume("rl:tenant:" + tenant, props.apiPerTenant());

    return Mono.zip(ipCheck, tenantCheck)
        .flatMap(
            both -> {
              RateLimiter.Decision ipDec = both.getT1();
              RateLimiter.Decision tenantDec = both.getT2();
              if (!ipDec.allowed() || !tenantDec.allowed()) {
                long retry = Math.max(ipDec.retryAfterSeconds(), tenantDec.retryAfterSeconds());
                return tooManyRequests(exchange, retry, ip, tenant);
              }
              // Surface the tighter of the two remaining budgets for client backoff.
              long remaining = min(ipDec.remaining(), tenantDec.remaining());
              if (remaining >= 0) {
                exchange
                    .getResponse()
                    .getHeaders()
                    .add("X-RateLimit-Remaining", String.valueOf(remaining));
              }
              return chain.filter(exchange);
            });
  }

  private static long min(long a, long b) {
    if (a < 0) return b;
    if (b < 0) return a;
    return Math.min(a, b);
  }

  /** First hop in X-Forwarded-For if present, else the socket address. */
  private String clientIp(ServerHttpRequest request) {
    String xff = request.getHeaders().getFirst("X-Forwarded-For");
    if (xff != null && !xff.isBlank()) {
      int comma = xff.indexOf(',');
      return (comma > 0 ? xff.substring(0, comma) : xff).trim();
    }
    if (request.getRemoteAddress() != null && request.getRemoteAddress().getAddress() != null) {
      return request.getRemoteAddress().getAddress().getHostAddress();
    }
    return "unknown";
  }

  /** Best-effort tenant extraction; a bad/absent token simply yields no tenant. */
  private String tenantFromJwt(ServerHttpRequest request) {
    String auth = request.getHeaders().getFirst("Authorization");
    if (auth == null || !auth.startsWith(AuthHeaders.BEARER)) {
      return null;
    }
    try {
      Object tenant =
          Jwts.parser()
              .verifyWith(key)
              .build()
              .parseSignedClaims(auth.substring(AuthHeaders.BEARER.length()))
              .getPayload()
              .get("tenant_id");
      return tenant == null ? null : tenant.toString();
    } catch (Exception ignored) {
      return null;
    }
  }

  private Mono<Void> tooManyRequests(
      ServerWebExchange exchange, long retryAfterSeconds, String ip, String tenant) {
    log.warn(
        "Rate limit exceeded: path={} requestId={} ip={} tenant={} retryAfterSeconds={}",
        exchange.getRequest().getPath().value(),
        exchange.getRequest().getHeaders().getFirst("X-Request-Id"),
        ip,
        tenant,
        retryAfterSeconds);
    var response = exchange.getResponse();
    response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
    response.getHeaders().add("Retry-After", String.valueOf(Math.max(1, retryAfterSeconds)));
    return response.setComplete();
  }

  @Override
  public int getOrder() {
    return -110; // ahead of JwtEdgeFilter (-100) so floods are capped first
  }
}
