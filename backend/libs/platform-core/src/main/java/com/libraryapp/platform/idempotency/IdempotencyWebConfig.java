package com.libraryapp.platform.idempotency;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Registers {@link IdempotencyKeyInterceptor} globally; it no-ops for handlers without {@link
 * Idempotent}.
 */
@Configuration
public class IdempotencyWebConfig implements WebMvcConfigurer {

  private final IdempotencyKeyInterceptor interceptor;

  public IdempotencyWebConfig(IdempotencyKeyInterceptor interceptor) {
    this.interceptor = interceptor;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(interceptor);
  }
}
