package com.libraryapp.identity.internal;

import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.email.EmailDeliveryException;
import com.libraryapp.platform.email.EmailSender;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Backs both "forgot password" and tenant-owner invite links with one token mechanism (see {@link
 * SecurityToken}). {@link #requestReset} always appears to succeed regardless of whether the email
 * exists, matching {@code AuthService}'s vague-on-failure convention against enumeration.
 */
@Service
public class PasswordResetService {

  private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
  private static final SecureRandom RANDOM = new SecureRandom();

  private final UserRepository users;
  private final SecurityTokenRepository tokens;
  private final PasswordEncoder passwordEncoder;
  private final EmailSender emailSender;
  private final AuditService audit;
  private final String frontendBaseUrl;
  private final Duration resetTtl;
  private final Duration inviteTtl;

  public PasswordResetService(
      UserRepository users,
      SecurityTokenRepository tokens,
      PasswordEncoder passwordEncoder,
      EmailSender emailSender,
      AuditService audit,
      @Value("${app.frontend.base-url:http://localhost:5173}") String frontendBaseUrl,
      @Value("${app.security.reset-token-ttl-minutes:60}") long resetTtlMinutes,
      @Value("${app.security.invite-token-ttl-days:7}") long inviteTtlDays) {
    this.users = users;
    this.tokens = tokens;
    this.passwordEncoder = passwordEncoder;
    this.emailSender = emailSender;
    this.audit = audit;
    this.frontendBaseUrl = frontendBaseUrl;
    this.resetTtl = Duration.ofMinutes(resetTtlMinutes);
    this.inviteTtl = Duration.ofDays(inviteTtlDays);
  }

  public void requestReset(String email) {
    users
        .findByEmail(email)
        .filter(u -> "ACTIVE".equals(u.getStatus()))
        .ifPresent(
            user -> {
              issueAndSend(user, SecurityToken.Purpose.RESET, resetTtl, "Reset your password");
              audit.recordForTenant(
                  user.getTenantId(),
                  AuditActions.PASSWORD_RESET_REQUESTED,
                  "User",
                  user.getId(),
                  null,
                  null,
                  "Password reset requested for " + user.getEmail());
            });
  }

  /** Called right after a PENDING owner account is created — see TenantProvisioningService. */
  public void sendInvite(User user) {
    issueAndSend(user, SecurityToken.Purpose.INVITE, inviteTtl, "Set up your library account");
    audit.recordForTenant(
        user.getTenantId(),
        AuditActions.OWNER_INVITED,
        "User",
        user.getId(),
        null,
        null,
        "Invite sent to " + user.getEmail());
  }

  public void resetPassword(String rawToken, String newPassword) {
    SecurityToken token =
        tokens
            .findByTokenHash(hash(rawToken))
            .filter(t -> t.getUsedAt() == null)
            .filter(t -> t.getExpiresAt().isAfter(Instant.now()))
            .orElseThrow(() -> ApiException.badRequest("This link is invalid or has expired."));

    User user =
        users
            .findById(token.getUserId())
            .orElseThrow(() -> ApiException.badRequest("This link is invalid or has expired."));

    user.setPasswordHash(passwordEncoder.encode(newPassword));
    if (token.getPurpose() == SecurityToken.Purpose.INVITE) {
      user.setStatus("ACTIVE");
    }
    users.save(user);

    token.setUsedAt(Instant.now());
    tokens.save(token);

    audit.recordForTenant(
        user.getTenantId(),
        AuditActions.PASSWORD_RESET_COMPLETED,
        "User",
        user.getId(),
        null,
        null,
        "Password set via " + token.getPurpose().name().toLowerCase() + " link");
  }

  private void issueAndSend(
      User user, SecurityToken.Purpose purpose, Duration ttl, String subject) {
    tokens.deleteByUserIdAndPurpose(user.getId(), purpose);
    String rawToken = generateRawToken();
    tokens.save(new SecurityToken(user.getId(), hash(rawToken), purpose, Instant.now().plus(ttl)));

    String link = frontendBaseUrl + "/reset-password?token=" + rawToken;
    String intro =
        purpose == SecurityToken.Purpose.INVITE
            ? "You've been invited to set up your library on Reading Library. Click below to"
                + " create your password and get started:"
            : "We received a request to reset your password. Click below to choose a new one:";
    String body =
        "<p>Hi "
            + escape(user.getFullName())
            + ",</p>"
            + "<p>"
            + intro
            + "</p>"
            + "<p><a href=\""
            + link
            + "\">"
            + link
            + "</a></p>"
            + "<p>This link expires in "
            + formatTtl(ttl)
            + ". If you didn't expect this email, you can ignore it.</p>";

    try {
      emailSender.send(user.getEmail(), subject, body);
    } catch (EmailDeliveryException e) {
      log.error("Failed to send {} email to {}", purpose, user.getEmail(), e);
    }
  }

  private static String formatTtl(Duration ttl) {
    return ttl.toDays() >= 1 ? ttl.toDays() + " days" : ttl.toMinutes() + " minutes";
  }

  private static String escape(String s) {
    return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
  }

  private static String generateRawToken() {
    byte[] bytes = new byte[32];
    RANDOM.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private static String hash(String rawToken) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      return Base64.getEncoder()
          .encodeToString(digest.digest(rawToken.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 not available", e);
    }
  }
}
