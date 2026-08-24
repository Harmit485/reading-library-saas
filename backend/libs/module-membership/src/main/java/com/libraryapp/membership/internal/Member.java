package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A library member. M0 stores the core identity fields plus a {@code customFields} bag for
 * everything tenant-configurable; the full KYC model arrives in M2. The {@code customFields}
 * approach is what lets a tenant add/rename fields without a schema change.
 */
@Document("members")
@CompoundIndex(name = "tenant_mobile_idx", def = "{'tenantId': 1, 'primaryMobile': 1}")
public class Member extends TenantAwareDocument {

  private String membershipId;
  private String fullName;
  private String primaryMobile;
  private Map<String, Object> customFields = new HashMap<>();

  // KYC media / ID (M2)
  private String photoKey;
  private String idProofFileKey;
  private String idProofNumberMasked;
  // Full ID number, AES-GCM encrypted at rest (M10). Never serialized; read
  // only through the audited reveal endpoint.
  private String idProofNumberEncrypted;
  private boolean idProofVerifiedPendingUpload;

  // DPDP erasure (M10): PII anonymized on request; financial records survive.
  private boolean erased;
  private Instant erasedAt;

  public String getMembershipId() {
    return membershipId;
  }

  public void setMembershipId(String membershipId) {
    this.membershipId = membershipId;
  }

  public String getFullName() {
    return fullName;
  }

  public void setFullName(String fullName) {
    this.fullName = fullName;
  }

  public String getPrimaryMobile() {
    return primaryMobile;
  }

  public void setPrimaryMobile(String primaryMobile) {
    this.primaryMobile = primaryMobile;
  }

  public Map<String, Object> getCustomFields() {
    return customFields;
  }

  public void setCustomFields(Map<String, Object> customFields) {
    this.customFields = customFields;
  }

  public String getPhotoKey() {
    return photoKey;
  }

  public void setPhotoKey(String photoKey) {
    this.photoKey = photoKey;
  }

  public String getIdProofFileKey() {
    return idProofFileKey;
  }

  public void setIdProofFileKey(String idProofFileKey) {
    this.idProofFileKey = idProofFileKey;
  }

  public String getIdProofNumberMasked() {
    return idProofNumberMasked;
  }

  public void setIdProofNumberMasked(String idProofNumberMasked) {
    this.idProofNumberMasked = idProofNumberMasked;
  }

  @com.fasterxml.jackson.annotation.JsonIgnore
  public String getIdProofNumberEncrypted() {
    return idProofNumberEncrypted;
  }

  public void setIdProofNumberEncrypted(String idProofNumberEncrypted) {
    this.idProofNumberEncrypted = idProofNumberEncrypted;
  }

  public boolean isIdProofVerifiedPendingUpload() {
    return idProofVerifiedPendingUpload;
  }

  public void setIdProofVerifiedPendingUpload(boolean idProofVerifiedPendingUpload) {
    this.idProofVerifiedPendingUpload = idProofVerifiedPendingUpload;
  }

  public boolean isErased() {
    return erased;
  }

  public void setErased(boolean erased) {
    this.erased = erased;
  }

  public Instant getErasedAt() {
    return erasedAt;
  }

  public void setErasedAt(Instant erasedAt) {
    this.erasedAt = erasedAt;
  }
}
