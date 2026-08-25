package com.libraryapp.gateway.resilience;

import java.time.Instant;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

/**
 * Target of every route's {@code CircuitBreaker} filter fallback — reached when the breaker is open
 * or the call timed out. Logs loudly (this is exactly the "something is broken downstream" signal
 * an operator needs) and returns a uniform 503 instead of a raw connection error.
 */
@RestController
public class FallbackController {

  private static final Logger log = LoggerFactory.getLogger(FallbackController.class);

  @RequestMapping("/fallback/{service}")
  public Mono<ResponseEntity<Map<String, Object>>> fallback(
      @PathVariable String service, ServerHttpRequest request) {
    String requestId = request.getHeaders().getFirst("X-Request-Id");
    log.error(
        "Circuit open or timeout for service={} requestId={} path={}",
        service,
        requestId,
        request.getPath().value());
    Map<String, Object> body =
        Map.of(
            "timestamp",
            Instant.now().toString(),
            "status",
            503,
            "error",
            "Service Unavailable",
            "message",
            service + " is temporarily unavailable, please retry shortly");
    return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(body));
  }
}
