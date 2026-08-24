package com.libraryapp.identity.internal;

import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Ensures a platform super-admin exists on startup so the very first tenant can be onboarded.
 * Idempotent — does nothing if one already exists. Credentials come from the environment; the
 * default password is dev-only and must be overridden in real deployments.
 */
@Component
public class SuperAdminBootstrap implements ApplicationRunner {

  private static final Logger log = LoggerFactory.getLogger(SuperAdminBootstrap.class);

  private final UserRepository users;
  private final PasswordEncoder passwordEncoder;
  private final String email;
  private final String password;
  private final String fullName;

  public SuperAdminBootstrap(
      UserRepository users,
      PasswordEncoder passwordEncoder,
      @Value("${app.bootstrap.superadmin.email:admin@libraryapp.com}") String email,
      @Value("${app.bootstrap.superadmin.password:changeme-superadmin}") String password,
      @Value("${app.bootstrap.superadmin.full-name:Platform Admin}") String fullName) {
    this.users = users;
    this.passwordEncoder = passwordEncoder;
    this.email = email;
    this.password = password;
    this.fullName = fullName;
  }

  @Override
  public void run(ApplicationArguments args) {
    if (users.existsByAuthoritiesContaining(Role.SUPER_ADMIN.authority())) {
      return;
    }
    users.save(
        new User(
            null,
            email,
            passwordEncoder.encode(password),
            fullName,
            Set.of(Role.SUPER_ADMIN.authority()),
            "ACTIVE"));
    log.info("Seeded platform super-admin: {}", email);
  }
}
