package com.libraryapp.platform.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Refuses to start in a non-dev environment if the JWT signing secret is still the shared dev
 * default — every service ships that default so local dev works out of the box, but a real
 * deployment that forgets to override it would otherwise run with a publicly-known signing key.
 */
@Component
public class JwtSecretStartupGuard implements ApplicationRunner {

  static final String DEV_DEFAULT_SECRET = "change-me-dev-only-secret-change-me-dev-only-32b";

  private final AppSecurityProperties props;
  private final String environment;

  public JwtSecretStartupGuard(
      AppSecurityProperties props, @Value("${app.environment:dev}") String environment) {
    this.props = props;
    this.environment = environment;
  }

  @Override
  public void run(ApplicationArguments args) {
    if (!"dev".equalsIgnoreCase(environment) && DEV_DEFAULT_SECRET.equals(props.secret())) {
      throw new IllegalStateException(
          "app.security.jwt.secret is still the dev default in a non-dev environment "
              + "(app.environment="
              + environment
              + "). Set JWT_SECRET.");
    }
  }
}
