package com.libraryapp.gateway.filter;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Rejects requests to protected routes at the edge when the JWT is missing or its signature/expiry
 * is invalid — cheap fail-fast before proxying. The downstream services still perform full
 * authorization; this only offloads the obvious rejects. Public routes (auth, public pages,
 * actuator) pass through.
 */
@Component
public class JwtEdgeFilter implements GlobalFilter, Ordered {

  private static final Logger log = LoggerFactory.getLogger(JwtEdgeFilter.class);
  private static final String DEV_DEFAULT_SECRET =
      "change-me-dev-only-secret-change-me-dev-only-32b";

  private final SecretKey key;

  public JwtEdgeFilter(
      @Value("${app.security.jwt.secret}") String secret,
      @Value("${app.environment:dev}") String environment) {
    if (!"dev".equalsIgnoreCase(environment) && DEV_DEFAULT_SECRET.equals(secret)) {
      throw new IllegalStateException(
          "app.security.jwt.secret is still the dev default in a non-dev environment "
              + "(app.environment="
              + environment
              + "). Set JWT_SECRET.");
    }
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    String path = exchange.getRequest().getPath().value();
    if (isPublic(path)) {
      return chain.filter(exchange);
    }

    ServerHttpRequest request = exchange.getRequest();
    String authorization = request.getHeaders().getFirst("Authorization");
    if (authorization == null || !authorization.startsWith(AuthHeaders.BEARER)) {
      return unauthorized(exchange, "missing bearer token");
    }
    try {
      Jwts.parser()
          .verifyWith(key)
          .build()
          .parseSignedClaims(authorization.substring(AuthHeaders.BEARER.length()));
    } catch (Exception invalid) {
      return unauthorized(exchange, invalid.getClass().getSimpleName());
    }
    return chain.filter(exchange);
  }

  private boolean isPublic(String path) {
    return path.startsWith("/api/auth")
        || path.startsWith("/api/public")
        || path.startsWith("/actuator");
  }

  private Mono<Void> unauthorized(ServerWebExchange exchange, String reason) {
    log.warn(
        "Rejected unauthenticated request: path={} requestId={} reason={}",
        exchange.getRequest().getPath().value(),
        exchange.getRequest().getHeaders().getFirst("X-Request-Id"),
        reason);
    exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
    return exchange.getResponse().setComplete();
  }

  @Override
  public int getOrder() {
    return -100; // run before routing
  }
}
