package com.libraryapp.identity.internal;

import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.config.FieldConfigService;
import com.libraryapp.platform.tenant.TenantProvisionedEvent;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Onboards a new tenant: reserves the slug, creates the owner user, and seeds the tenant's default
 * field configurations so it works out of the box. Invoked by the platform super-admin.
 *
 * <p>The owner never receives a platform-chosen password: the account is created {@code PENDING}
 * with an unusable random password hash, and an invite email lets them set their own (see {@link
 * PasswordResetService#sendInvite}) — the same pattern as "forgot password".
 */
@Service
public class TenantProvisioningService {

  private static final SecureRandom RANDOM = new SecureRandom();

  private final TenantRepository tenants;
  private final UserRepository users;
  private final PasswordEncoder passwordEncoder;
  private final FieldConfigService fieldConfigService;
  private final PasswordResetService passwordResetService;
  private final ApplicationEventPublisher events;
  private final AuditService audit;

  public TenantProvisioningService(
      TenantRepository tenants,
      UserRepository users,
      PasswordEncoder passwordEncoder,
      FieldConfigService fieldConfigService,
      PasswordResetService passwordResetService,
      ApplicationEventPublisher events,
      AuditService audit) {
    this.tenants = tenants;
    this.users = users;
    this.passwordEncoder = passwordEncoder;
    this.fieldConfigService = fieldConfigService;
    this.passwordResetService = passwordResetService;
    this.events = events;
    this.audit = audit;
  }

  public record NewTenant(
      String slug, String name, String libCode, String ownerEmail, String ownerFullName) {}

  public record Provisioned(String tenantId, String slug, String ownerUserId) {}

  public Provisioned provision(NewTenant cmd) {
    if (tenants.existsBySlug(cmd.slug())) {
      throw ApiException.conflict("Slug already taken: " + cmd.slug());
    }
    if (users.existsByEmail(cmd.ownerEmail())) {
      throw ApiException.conflict("Email already in use: " + cmd.ownerEmail());
    }

    Tenant tenant = tenants.save(new Tenant(cmd.slug(), cmd.name(), cmd.libCode(), "ACTIVE"));

    User owner =
        users.save(
            new User(
                tenant.getId(),
                cmd.ownerEmail(),
                passwordEncoder.encode(randomUnusablePassword()),
                cmd.ownerFullName(),
                Set.of(Role.OWNER.authority()),
                "PENDING"));

    // Seed default field configs (student, …) under the new tenant.
    fieldConfigService.seedDefaultsForTenant(tenant.getId());

    // Let other modules seed their own defaults (library seeds rooms/shifts/plans).
    events.publishEvent(
        new TenantProvisionedEvent(tenant.getId(), tenant.getLibCode(), tenant.getName()));

    audit.recordForTenant(
        tenant.getId(),
        AuditActions.TENANT_CREATED,
        "Tenant",
        tenant.getId(),
        null,
        Map.of("slug", tenant.getSlug(), "name", tenant.getName(), "libCode", tenant.getLibCode()),
        "Provisioned tenant " + tenant.getSlug());
    audit.recordForTenant(
        tenant.getId(),
        AuditActions.USER_CREATED,
        "User",
        owner.getId(),
        null,
        Map.of("email", owner.getEmail(), "role", "OWNER"),
        "Created owner " + owner.getEmail());

    passwordResetService.sendInvite(owner);

    return new Provisioned(tenant.getId(), tenant.getSlug(), owner.getId());
  }

  private static String randomUnusablePassword() {
    byte[] bytes = new byte[24];
    RANDOM.nextBytes(bytes);
    return Base64.getEncoder().encodeToString(bytes);
  }
}
