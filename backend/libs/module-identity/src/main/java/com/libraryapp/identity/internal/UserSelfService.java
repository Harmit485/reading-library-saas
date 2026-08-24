package com.libraryapp.identity.internal;

import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/** The current (authenticated) user's own profile and password — self-service only. */
@Service
public class UserSelfService {

  private final UserRepository users;
  private final PasswordEncoder passwordEncoder;
  private final AuditService audit;

  public UserSelfService(
      UserRepository users, PasswordEncoder passwordEncoder, AuditService audit) {
    this.users = users;
    this.passwordEncoder = passwordEncoder;
    this.audit = audit;
  }

  public record Profile(
      String id,
      String email,
      String fullName,
      String phone,
      String tenantId,
      List<String> authorities,
      String status) {}

  public Profile me(String userId) {
    return toProfile(getOrThrow(userId));
  }

  public Profile updateProfile(String userId, String fullName, String phone) {
    User user = getOrThrow(userId);
    user.setFullName(fullName);
    user.setPhone(phone);
    users.save(user);
    return toProfile(user);
  }

  public void changePassword(String userId, String currentPassword, String newPassword) {
    User user = getOrThrow(userId);
    if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
      throw ApiException.badRequest("Current password is incorrect");
    }
    user.setPasswordHash(passwordEncoder.encode(newPassword));
    users.save(user);
    audit.recordForTenant(
        user.getTenantId(),
        AuditActions.PASSWORD_CHANGED,
        "User",
        user.getId(),
        null,
        null,
        "Password changed by user");
  }

  private User getOrThrow(String userId) {
    return users.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
  }

  private static Profile toProfile(User user) {
    return new Profile(
        user.getId(),
        user.getEmail(),
        user.getFullName(),
        user.getPhone(),
        user.getTenantId(),
        List.copyOf(user.getAuthorities()),
        user.getStatus());
  }
}
