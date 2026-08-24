package com.libraryapp.gateway.filter;

import java.util.List;
import java.util.UUID;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

/**
 * Stamps every inbound request with an {@code X-Request-Id} (minting one if the caller didn't
 * supply it) and forwards it downstream, so a single request can be traced across the gateway and
 * the services it fans out to. The services' MDC filter picks the header up and attaches it to
 * their structured logs.
 */
@Component
public class RequestIdFilter implements GlobalFilter, Ordered {

  private static final String HEADER = "X-Request-Id";

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    String requestId = exchange.getRequest().getHeaders().getFirst(HEADER);
    if (!StringUtils.hasText(requestId)) {
      requestId = UUID.randomUUID().toString();
    }
    final String id = requestId;
    ServerWebExchange mutated =
        exchange.mutate().request(r -> r.headers(h -> h.set(HEADER, id))).build();
    // Only stamp the response ourselves when we short-circuit (rate-limit /
    // auth reject) and there is no downstream to own the header; otherwise the
    // proxied service sets it, avoiding a duplicate.
    mutated
        .getResponse()
        .beforeCommit(
            () -> {
              mutated.getResponse().getHeaders().putIfAbsent(HEADER, List.of(id));
              return Mono.empty();
            });
    return chain.filter(mutated);
  }

  @Override
  public int getOrder() {
    return -120; // before rate-limit (-110) and JWT (-100) so every log has it
  }
}
