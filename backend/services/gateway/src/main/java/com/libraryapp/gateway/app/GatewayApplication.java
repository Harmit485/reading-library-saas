package com.libraryapp.gateway.app;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Reactive API Gateway (Spring Cloud Gateway). Single entry point for clients: routes to the
 * services, validates the JWT signature at the edge, and enforces per-tenant + per-IP token-bucket
 * rate limiting in Redis. Standalone by design (WebFlux) — it shares no code with the MVC
 * platform-core.
 */
@SpringBootApplication(scanBasePackages = "com.libraryapp.gateway")
public class GatewayApplication {

  public static void main(String[] args) {
    SpringApplication.run(GatewayApplication.class, args);
  }
}
