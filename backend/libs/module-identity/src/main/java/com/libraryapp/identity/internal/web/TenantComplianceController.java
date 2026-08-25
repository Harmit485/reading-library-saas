package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.TenantComplianceService;
import com.libraryapp.platform.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.io.IOException;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Owner self-service submission of the library's own identity/legal documents for platform
 * verification — govt-compliance KYC for the business, not to be confused with the member-facing
 * KYC the owner collects from members ({@code MemberMediaController}).
 */
@RestController
@RequestMapping("/api/tenant/compliance")
public class TenantComplianceController {

  private final TenantComplianceService complianceService;

  public TenantComplianceController(TenantComplianceService complianceService) {
    this.complianceService = complianceService;
  }

  @GetMapping
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public TenantComplianceService.ComplianceSummary summary() {
    return complianceService.summary(TenantContext.require());
  }

  public record IdProofNumberRequest(@NotBlank String idProofNumber) {}

  @PostMapping("/id-proof-number")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public TenantComplianceService.ComplianceSummary submitIdProofNumber(
      @Valid @RequestBody IdProofNumberRequest request) {
    return complianceService.submitIdProofNumber(TenantContext.require(), request.idProofNumber());
  }

  @PostMapping("/id-proof-file")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public TenantComplianceService.ComplianceSummary uploadIdProofFile(
      @RequestParam("file") MultipartFile file) throws IOException {
    return complianceService.attachIdProofFile(
        TenantContext.require(), file.getBytes(), file.getContentType());
  }

  @PostMapping("/business-doc")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public TenantComplianceService.ComplianceSummary uploadBusinessDoc(
      @RequestParam("file") MultipartFile file) throws IOException {
    return complianceService.attachBusinessDoc(
        TenantContext.require(), file.getBytes(), file.getContentType());
  }

  @GetMapping("/id-proof-file")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public ResponseEntity<byte[]> idProofFile() {
    var f = complianceService.idProofFileBytes(TenantContext.require());
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(f.contentType()))
        .body(f.content());
  }

  @GetMapping("/business-doc")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public ResponseEntity<byte[]> businessDoc() {
    var f = complianceService.businessDocBytes(TenantContext.require());
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(f.contentType()))
        .body(f.content());
  }

  /** Audited reveal of the owner's own full (encrypted-at-rest) ID number. */
  @GetMapping("/id-proof-number/reveal")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public Map<String, String> revealIdProofNumber() {
    return Map.of("idProofNumber", complianceService.revealIdProofNumber(TenantContext.require()));
  }
}
