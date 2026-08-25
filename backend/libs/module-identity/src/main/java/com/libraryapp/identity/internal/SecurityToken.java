package com.libraryapp.identity.internal;

import java.time.Instant;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A one-time, expiring token backing both "forgot password" and tenant-owner invite links — the
 * underlying action (prove control of an email, then set a password) is identical, only the
 * downstream side-effect on {@link User#getStatus()} differs (see {@code PasswordResetService}).
 *
 * <p>Only a hash of the raw token is stored, same principle as password hashing: a Mongo dump alone
 * must not yield a usable link. Global document (not tenant-scoped) — mirrors {@link User}.
 */
@Document("security_tokens")
public class SecurityToken {

  public enum Purpose {
    RESET,
    INVITE
  }

  @Id private String id;

  @Indexed private String userId;

  @Indexed(unique = true)
  private String tokenHash;

  private Purpose purpose;
  private Instant expiresAt;
  private Instant usedAt;

  @CreatedDate private Instant createdAt;

  public SecurityToken() {}

  public SecurityToken(String userId, String tokenHash, Purpose purpose, Instant expiresAt) {
    this.userId = userId;
    this.tokenHash = tokenHash;
    this.purpose = purpose;
    this.expiresAt = expiresAt;
  }

  public String getId() {
    return id;
  }

  public String getUserId() {
    return userId;
  }

  public String getTokenHash() {
    return tokenHash;
  }

  public Purpose getPurpose() {
    return purpose;
  }

  public Instant getExpiresAt() {
    return expiresAt;
  }

  public Instant getUsedAt() {
    return usedAt;
  }

  public void setUsedAt(Instant usedAt) {
    this.usedAt = usedAt;
  }
}
