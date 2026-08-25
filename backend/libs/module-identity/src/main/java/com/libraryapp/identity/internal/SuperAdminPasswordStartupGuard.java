package com.libraryapp.identity.internal;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Refuses to start in a non-dev environment if the super-admin bootstrap password is still the
 * shared dev default — mirrors {@code JwtSecretStartupGuard}, since a forgotten override here would
 * leave the platform's most privileged account behind a publicly-known password.
 */
@Component
public class SuperAdminPasswordStartupGuard implements ApplicationRunner {

  static final String DEV_DEFAULT_PASSWORD = "changeme-superadmin";

  private final String environment;
  private final String password;

  public SuperAdminPasswordStartupGuard(
      @Value("${app.environment:dev}") String environment,
      @Value("${app.bootstrap.superadmin.password:changeme-superadmin}") String password) {
    this.environment = environment;
    this.password = password;
  }

  @Override
  public void run(ApplicationArguments args) {
    if (!"dev".equalsIgnoreCase(environment) && DEV_DEFAULT_PASSWORD.equals(password)) {
      throw new IllegalStateException(
          "app.bootstrap.superadmin.password is still the dev default in a non-dev environment "
              + "(app.environment="
              + environment
              + "). Set SUPERADMIN_PASSWORD.");
    }
  }
}
