package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.TenantProvisioningService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Platform super-admin operations. Guarded by {@code ROLE_SUPER_ADMIN}; a tenant owner cannot reach
 * these.
 */
@RestController
@RequestMapping("/api/admin/tenants")
public class SuperAdminController {

  private final TenantProvisioningService provisioningService;

  public SuperAdminController(TenantProvisioningService provisioningService) {
    this.provisioningService = provisioningService;
  }

  /**
   * Super-admin request to onboard a tenant plus its owner. Slug is URL-safe (used as the tenant
   * subdomain). These are platform-level fields, not tenant-configurable, so bean validation is
   * appropriate here. No password here — the owner sets their own via the invite email sent on
   * creation (see {@code TenantProvisioningService}).
   */
  public record CreateTenantRequest(
      @NotBlank
          @Pattern(
              regexp = "^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$",
              message = "slug must be lowercase letters, digits and hyphens")
          String slug,
      @NotBlank String name,
      @NotBlank String libCode,
      @NotBlank @Email String ownerEmail,
      @NotBlank String ownerFullName) {}

  public record CreateTenantResponse(String tenantId, String slug, String ownerUserId) {}

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public CreateTenantResponse create(@Valid @RequestBody CreateTenantRequest request) {
    var provisioned =
        provisioningService.provision(
            new TenantProvisioningService.NewTenant(
                request.slug(),
                request.name(),
                request.libCode(),
                request.ownerEmail(),
                request.ownerFullName()));
    return new CreateTenantResponse(
        provisioned.tenantId(), provisioned.slug(), provisioned.ownerUserId());
  }
}
