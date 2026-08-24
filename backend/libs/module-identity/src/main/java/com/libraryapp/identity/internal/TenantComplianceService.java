package com.libraryapp.identity.internal;

import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.crypto.FieldCipher;
import com.libraryapp.platform.storage.FileStorage;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * The owner's own identity/legal-document verification — govt-compliance KYC for the library
 * business itself, distinct from {@code MemberKycArtifactService} which handles KYC the owner
 * collects *from* members. Mirrors the same masked + AES-GCM-encrypted-at-rest pattern.
 *
 * <p>Takes an explicit {@code tenantId} rather than reading {@link
 * com.libraryapp.platform.tenant.TenantContext}, since it serves two callers with different
 * contexts: the owner acting on their own tenant, and the platform super-admin (who has no bound
 * tenant) reviewing any tenant during verification.
 */
@Service
public class TenantComplianceService {

  private final TenantRepository tenants;
  private final FileStorage fileStorage;
  private final FieldCipher fieldCipher;
  private final AuditService audit;

  public TenantComplianceService(
      TenantRepository tenants,
      FileStorage fileStorage,
      FieldCipher fieldCipher,
      AuditService audit) {
    this.tenants = tenants;
    this.fileStorage = fileStorage;
    this.fieldCipher = fieldCipher;
    this.audit = audit;
  }

  public record ComplianceSummary(
      String tenantId,
      String slug,
      String name,
      String idProofNumberMasked,
      boolean hasIdProofFile,
      boolean hasBusinessDoc,
      String verificationStatus,
      String verificationNote) {}

  public record FileContent(byte[] content, String contentType) {}

  public ComplianceSummary summary(String tenantId) {
    return toSummary(get(tenantId));
  }

  /** Every tenant's verification summary, for the super-admin's review queue. */
  public List<ComplianceSummary> listAll() {
    return tenants.findAll().stream().map(TenantComplianceService::toSummary).toList();
  }

  public ComplianceSummary submitIdProofNumber(String tenantId, String number) {
    Tenant tenant = get(tenantId);
    if (number.length() >= 4) {
      tenant.setOwnerIdProofNumberMasked("XXXX XXXX " + number.substring(number.length() - 4));
    }
    if (fieldCipher.isEnabled()) {
      tenant.setOwnerIdProofNumberEncrypted(fieldCipher.encrypt(number));
    }
    tenants.save(tenant);
    return toSummary(tenant);
  }

  public ComplianceSummary attachIdProofFile(String tenantId, byte[] content, String contentType) {
    Tenant tenant = get(tenantId);
    String key = "tenants/" + tenantId + "/compliance/id-proof";
    fileStorage.upload(key, content, contentType == null ? "image/jpeg" : contentType);
    tenant.setOwnerIdProofFileKey(key);
    tenants.save(tenant);
    return toSummary(tenant);
  }

  public ComplianceSummary attachBusinessDoc(String tenantId, byte[] content, String contentType) {
    Tenant tenant = get(tenantId);
    String key = "tenants/" + tenantId + "/compliance/business-doc";
    String type = contentType == null ? "application/pdf" : contentType;
    fileStorage.upload(key, content, type);
    tenant.setBusinessDocFileKey(key);
    tenant.setBusinessDocContentType(type);
    tenants.save(tenant);
    return toSummary(tenant);
  }

  public FileContent idProofFileBytes(String tenantId) {
    Tenant tenant = get(tenantId);
    if (tenant.getOwnerIdProofFileKey() == null) {
      throw ApiException.notFound("No ID proof file uploaded");
    }
    return new FileContent(fileStorage.download(tenant.getOwnerIdProofFileKey()), "image/jpeg");
  }

  public FileContent businessDocBytes(String tenantId) {
    Tenant tenant = get(tenantId);
    if (tenant.getBusinessDocFileKey() == null) {
      throw ApiException.notFound("No business document uploaded");
    }
    return new FileContent(
        fileStorage.download(tenant.getBusinessDocFileKey()), tenant.getBusinessDocContentType());
  }

  /** Decrypt and return the owner's full ID number. Every call is written to the audit log. */
  public String revealIdProofNumber(String tenantId) {
    Tenant tenant = get(tenantId);
    if (tenant.getOwnerIdProofNumberEncrypted() == null) {
      throw ApiException.notFound("No full ID number on record (stored masked-only)");
    }
    String number = fieldCipher.decrypt(tenant.getOwnerIdProofNumberEncrypted());
    audit.recordForTenant(
        tenantId,
        AuditActions.OWNER_ID_PROOF_REVEALED,
        "Tenant",
        tenantId,
        null,
        Map.of("masked", String.valueOf(tenant.getOwnerIdProofNumberMasked())),
        "Revealed owner's full ID number for tenant " + tenant.getSlug());
    return number;
  }

  /** Super-admin review decision. {@code status} is one of PENDING / VERIFIED / REJECTED. */
  public ComplianceSummary setVerification(String tenantId, String status, String note) {
    Tenant tenant = get(tenantId);
    tenant.setVerificationStatus(status);
    tenant.setVerificationNote(note);
    tenants.save(tenant);
    audit.recordForTenant(
        tenantId,
        AuditActions.TENANT_VERIFICATION_UPDATED,
        "Tenant",
        tenantId,
        null,
        Map.of("status", status),
        "Set verification status to " + status + " for tenant " + tenant.getSlug());
    return toSummary(tenant);
  }

  private Tenant get(String tenantId) {
    return tenants.findById(tenantId).orElseThrow(() -> ApiException.notFound("Tenant not found"));
  }

  private static ComplianceSummary toSummary(Tenant tenant) {
    return new ComplianceSummary(
        tenant.getId(),
        tenant.getSlug(),
        tenant.getName(),
        tenant.getOwnerIdProofNumberMasked(),
        tenant.getOwnerIdProofFileKey() != null,
        tenant.getBusinessDocFileKey() != null,
        tenant.getVerificationStatus(),
        tenant.getVerificationNote());
  }
}
