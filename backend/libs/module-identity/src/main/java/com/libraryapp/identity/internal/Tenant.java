package com.libraryapp.identity.internal;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A tenant (a library). Global document — its {@code id} is the {@code tenantId} every other
 * collection is scoped by. Managed by the platform super-admin, so it is NOT tenant-scoped itself.
 */
@Document("tenants")
public class Tenant {

  @Id private String id;

  @Indexed(unique = true)
  private String slug;

  private String name;
  private String libCode;
  private String status;
  private String address;
  private String gstNumber;
  private String logoKey;
  private String logoContentType;

  // Owner KYC / legal-document verification (govt compliance), mirrors Member KYC:
  // masked + AES-GCM-encrypted number, files kept in object storage, reviewed by super-admin.
  private String ownerIdProofNumberMasked;
  private String ownerIdProofNumberEncrypted;
  private String ownerIdProofFileKey;
  private String businessDocFileKey;
  private String businessDocContentType;
  private String verificationStatus = "PENDING";
  private String verificationNote;

  @CreatedDate private Instant createdAt;

  public Tenant() {}

  public Tenant(String slug, String name, String libCode, String status) {
    this.slug = slug;
    this.name = name;
    this.libCode = libCode;
    this.status = status;
  }

  public String getId() {
    return id;
  }

  public String getSlug() {
    return slug;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getLibCode() {
    return libCode;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address;
  }

  public String getGstNumber() {
    return gstNumber;
  }

  public void setGstNumber(String gstNumber) {
    this.gstNumber = gstNumber;
  }

  public String getLogoKey() {
    return logoKey;
  }

  public void setLogoKey(String logoKey) {
    this.logoKey = logoKey;
  }

  public String getLogoContentType() {
    return logoContentType;
  }

  public void setLogoContentType(String logoContentType) {
    this.logoContentType = logoContentType;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public String getOwnerIdProofNumberMasked() {
    return ownerIdProofNumberMasked;
  }

  public void setOwnerIdProofNumberMasked(String ownerIdProofNumberMasked) {
    this.ownerIdProofNumberMasked = ownerIdProofNumberMasked;
  }

  @JsonIgnore
  public String getOwnerIdProofNumberEncrypted() {
    return ownerIdProofNumberEncrypted;
  }

  public void setOwnerIdProofNumberEncrypted(String ownerIdProofNumberEncrypted) {
    this.ownerIdProofNumberEncrypted = ownerIdProofNumberEncrypted;
  }

  public String getOwnerIdProofFileKey() {
    return ownerIdProofFileKey;
  }

  public void setOwnerIdProofFileKey(String ownerIdProofFileKey) {
    this.ownerIdProofFileKey = ownerIdProofFileKey;
  }

  public String getBusinessDocFileKey() {
    return businessDocFileKey;
  }

  public void setBusinessDocFileKey(String businessDocFileKey) {
    this.businessDocFileKey = businessDocFileKey;
  }

  public String getBusinessDocContentType() {
    return businessDocContentType;
  }

  public void setBusinessDocContentType(String businessDocContentType) {
    this.businessDocContentType = businessDocContentType;
  }

  public String getVerificationStatus() {
    return verificationStatus;
  }

  public void setVerificationStatus(String verificationStatus) {
    this.verificationStatus = verificationStatus;
  }

  public String getVerificationNote() {
    return verificationNote;
  }

  public void setVerificationNote(String verificationNote) {
    this.verificationNote = verificationNote;
  }
}
