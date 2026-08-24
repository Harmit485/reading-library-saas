package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.TenantComplianceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Super-admin review of a tenant's owner identity/legal-document verification. Separate from
 * {@link SuperAdminController} (tenant provisioning) for the same reason {@code
 * MemberMediaController} is split from {@code MembershipController} — distinct responsibility,
 * same controller family.
 */
@RestController
public class SuperAdminComplianceController {

  private final TenantComplianceService complianceService;

  public SuperAdminComplianceController(TenantComplianceService complianceService) {
    this.complianceService = complianceService;
  }

  @GetMapping("/api/admin/tenants/compliance")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public List<TenantComplianceService.ComplianceSummary> listAll() {
    return complianceService.listAll();
  }

  @GetMapping("/api/admin/tenants/{tenantId}/compliance")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public TenantComplianceService.ComplianceSummary summary(@PathVariable String tenantId) {
    return complianceService.summary(tenantId);
  }

  @GetMapping("/api/admin/tenants/{tenantId}/compliance/id-proof-file")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public ResponseEntity<byte[]> idProofFile(@PathVariable String tenantId) {
    var f = complianceService.idProofFileBytes(tenantId);
    return ResponseEntity.ok().contentType(MediaType.parseMediaType(f.contentType())).body(f.content());
  }

  @GetMapping("/api/admin/tenants/{tenantId}/compliance/business-doc")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public ResponseEntity<byte[]> businessDoc(@PathVariable String tenantId) {
    var f = complianceService.businessDocBytes(tenantId);
    return ResponseEntity.ok().contentType(MediaType.parseMediaType(f.contentType())).body(f.content());
  }

  /** Audited reveal of a tenant owner's full ID number, for the platform reviewer. */
  @GetMapping("/api/admin/tenants/{tenantId}/compliance/id-proof-number/reveal")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public Map<String, String> revealIdProofNumber(@PathVariable String tenantId) {
    return Map.of("idProofNumber", complianceService.revealIdProofNumber(tenantId));
  }

  public record VerificationRequest(
      @NotBlank @Pattern(regexp = "PENDING|VERIFIED|REJECTED") String status, String note) {}

  @PutMapping("/api/admin/tenants/{tenantId}/compliance/verification")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).SUPER_ADMIN)")
  public TenantComplianceService.ComplianceSummary setVerification(
      @PathVariable String tenantId, @Valid @RequestBody VerificationRequest request) {
    return complianceService.setVerification(tenantId, request.status(), request.note());
  }
}
