package com.libraryapp.platform.tenant;

import java.time.Instant;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.annotation.Version;

/**
 * Base class for every persisted document. Carries the {@code tenantId} discriminator that scopes
 * all data, plus optimistic-locking and audit timestamps. Concrete entities extend this and add
 * their own fields; the tenant-aware repository sets {@code tenantId} automatically on save.
 *
 * <p>Every collection must have a compound index beginning with {@code tenantId} (created via
 * Mongock migrations).
 */
public abstract class TenantAwareDocument {

  @Id private String id;

  private String tenantId;

  @Version private Long version;

  @CreatedDate private Instant createdAt;

  @LastModifiedDate private Instant updatedAt;

  public String getId() {
    return id;
  }

  public void setId(String id) {
    this.id = id;
  }

  public String getTenantId() {
    return tenantId;
  }

  public void setTenantId(String tenantId) {
    this.tenantId = tenantId;
  }

  public Long getVersion() {
    return version;
  }

  public void setVersion(Long version) {
    this.version = version;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public void setCreatedAt(Instant createdAt) {
    this.createdAt = createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public void setUpdatedAt(Instant updatedAt) {
    this.updatedAt = updatedAt;
  }
}
