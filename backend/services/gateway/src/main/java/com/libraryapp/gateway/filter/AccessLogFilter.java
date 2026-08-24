package com.libraryapp.gateway.filter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Logs one line per request at the edge — method, path, status, duration, requestId — the gateway's
 * equivalent of the services' MDC-tagged logs. WebFlux's reactive threads don't carry SLF4J's
 * thread-local MDC across async boundaries the way a servlet filter's thread does, so this logs the
 * fields explicitly instead of relying on MDC.
 *
 * <p>Ordered to run immediately after {@link RequestIdFilter} (not before): Spring Cloud Gateway
 * passes each filter the exchange as mutated by every earlier filter, and {@link RequestIdFilter}
 * replaces the exchange with a new instance carrying the stamped header — a filter ordered ahead of
 * it would still be holding the pre-mutation exchange in its own closure and would log a blank
 * requestId whenever the caller didn't already send one. Sitting just after it means this filter
 * wraps everything from rate-limiting through the proxied call, so its completion callback still
 * fires last, once the final response status is set.
 */
@Component
public class AccessLogFilter implements GlobalFilter, Ordered {

  private static final Logger log = LoggerFactory.getLogger(AccessLogFilter.class);

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    long start = System.nanoTime();
    ServerHttpRequest request = exchange.getRequest();
    return chain
        .filter(exchange)
        .doFinally(
            signal -> {
              long durationMs = (System.nanoTime() - start) / 1_000_000;
              Integer status =
                  exchange.getResponse().getStatusCode() != null
                      ? exchange.getResponse().getStatusCode().value()
                      : null;
              String requestId = exchange.getRequest().getHeaders().getFirst("X-Request-Id");
              log.info(
                  "{} {} -> {} ({} ms) requestId={} signal={}",
                  request.getMethod(),
                  request.getPath().value(),
                  status,
                  durationMs,
                  requestId,
                  signal);
            });
  }

  @Override
  public int getOrder() {
    return -115; // just after RequestIdFilter (-120), before RateLimitFilter (-110)
  }
}
