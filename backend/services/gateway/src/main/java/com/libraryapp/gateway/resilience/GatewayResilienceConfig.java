package com.libraryapp.gateway.resilience;

import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.timelimiter.TimeLimiterConfig;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.cloud.circuitbreaker.resilience4j.ReactiveResilience4JCircuitBreakerFactory;
import org.springframework.cloud.circuitbreaker.resilience4j.Resilience4JConfigBuilder;
import org.springframework.cloud.client.circuitbreaker.Customizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.event.EventListener;

/**
 * Default circuit breaker + timeout for every downstream route (core/notifications/analytics),
 * matched by the {@code CircuitBreaker} gateway filter's {@code name} arg in application.yml. A
 * hung or failing service trips its breaker so the gateway fails fast (503 via {@link
 * FallbackController}) instead of every gateway worker piling up on a service that will never
 * answer in time — the same "one tenant's stuck request must not exhaust the pool" problem the
 * httpclient timeout already guards, but for repeated failures rather than a single slow call.
 */
@Configuration
public class GatewayResilienceConfig {

  private static final Logger log = LoggerFactory.getLogger(GatewayResilienceConfig.class);

  @Bean
  public Customizer<ReactiveResilience4JCircuitBreakerFactory> defaultCircuitBreakerCustomizer(
      @Value("${app.resilience.timeout-seconds:15}") long timeoutSeconds,
      @Value("${app.resilience.failure-rate-threshold:50}") float failureRateThreshold,
      @Value("${app.resilience.wait-duration-in-open-state-seconds:10}") long waitDurationSeconds,
      @Value("${app.resilience.sliding-window-size:20}") int slidingWindowSize,
      @Value("${app.resilience.minimum-number-of-calls:10}") int minimumNumberOfCalls) {
    return factory ->
        factory.configureDefault(
            id ->
                new Resilience4JConfigBuilder(id)
                    .timeLimiterConfig(
                        TimeLimiterConfig.custom()
                            .timeoutDuration(Duration.ofSeconds(timeoutSeconds))
                            .build())
                    .circuitBreakerConfig(
                        CircuitBreakerConfig.custom()
                            .failureRateThreshold(failureRateThreshold)
                            .waitDurationInOpenState(Duration.ofSeconds(waitDurationSeconds))
                            .slidingWindowSize(slidingWindowSize)
                            .minimumNumberOfCalls(minimumNumberOfCalls)
                            .permittedNumberOfCallsInHalfOpenState(5)
                            .build())
                    .build());
  }

  /**
   * Log every circuit breaker's state transitions (CLOSED/OPEN/HALF_OPEN) so an incident shows up
   * in logs the moment a downstream service starts failing, not just when a customer complains.
   * Attached on startup since breakers are created lazily per route name on first use.
   */
  @EventListener(ApplicationReadyEvent.class)
  public void logCircuitBreakerTransitions(ApplicationReadyEvent event) {
    CircuitBreakerRegistry registry =
        event.getApplicationContext().getBean(CircuitBreakerRegistry.class);
    registry
        .getEventPublisher()
        .onEntryAdded(
            entryAdded ->
                entryAdded
                    .getAddedEntry()
                    .getEventPublisher()
                    .onStateTransition(
                        transition ->
                            log.warn(
                                "Circuit breaker '{}' {} -> {}",
                                entryAdded.getAddedEntry().getName(),
                                transition.getStateTransition().getFromState(),
                                transition.getStateTransition().getToState())));
  }
}
