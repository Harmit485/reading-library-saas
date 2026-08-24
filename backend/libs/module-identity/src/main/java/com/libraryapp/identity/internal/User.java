package com.libraryapp.identity.internal;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A platform user. Global document with a nullable {@code tenantId}:
 *
 * <ul>
 *   <li>super-admin → {@code tenantId == null}, authority {@code ROLE_SUPER_ADMIN}
 *   <li>owner/staff/member → {@code tenantId} set to their tenant
 * </ul>
 *
 * Not tenant-scoped because login must find a user before any tenant context exists, and the
 * super-admin has no tenant. Email is globally unique (M0).
 */
@Document("users")
public class User {

  @Id private String id;

  private String tenantId;

  @Indexed(unique = true)
  private String email;

  private String passwordHash;
  private String fullName;
  private String phone;
  private Set<String> authorities = new LinkedHashSet<>();
  private String status;

  @CreatedDate private Instant createdAt;

  public User() {}

  public User(
      String tenantId,
      String email,
      String passwordHash,
      String fullName,
      Set<String> authorities,
      String status) {
    this.tenantId = tenantId;
    this.email = email;
    this.passwordHash = passwordHash;
    this.fullName = fullName;
    this.authorities = new LinkedHashSet<>(authorities);
    this.status = status;
  }

  public String getId() {
    return id;
  }

  public String getTenantId() {
    return tenantId;
  }

  public String getEmail() {
    return email;
  }

  public String getPasswordHash() {
    return passwordHash;
  }

  public void setPasswordHash(String passwordHash) {
    this.passwordHash = passwordHash;
  }

  public String getFullName() {
    return fullName;
  }

  public void setFullName(String fullName) {
    this.fullName = fullName;
  }

  public String getPhone() {
    return phone;
  }

  public void setPhone(String phone) {
    this.phone = phone;
  }

  public Set<String> getAuthorities() {
    return authorities;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }
}
