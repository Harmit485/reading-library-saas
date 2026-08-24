package com.libraryapp.identity.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.security.JwtService;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Authenticates users and mints tokens. Deliberately vague on failure (same message for unknown
 * email vs wrong password) to avoid user enumeration.
 */
@Service
public class AuthService {

  private final UserRepository users;
  private final TenantRepository tenants;
  private final PasswordEncoder passwordEncoder;
  private final JwtService jwtService;

  public AuthService(
      UserRepository users,
      TenantRepository tenants,
      PasswordEncoder passwordEncoder,
      JwtService jwtService) {
    this.users = users;
    this.tenants = tenants;
    this.passwordEncoder = passwordEncoder;
    this.jwtService = jwtService;
  }

  public record Tokens(
      String accessToken,
      String refreshToken,
      String userId,
      String tenantId,
      String tenantSlug,
      String fullName,
      List<String> authorities) {}

  public Tokens login(String email, String rawPassword) {
    User user =
        users
            .findByEmail(email)
            .orElseThrow(() -> ApiException.unauthorized("Invalid email or password"));

    if (!"ACTIVE".equals(user.getStatus())
        || !passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
      throw ApiException.unauthorized("Invalid email or password");
    }

    String access =
        jwtService.issueAccessToken(user.getId(), user.getTenantId(), user.getAuthorities());
    String refresh = jwtService.issueRefreshToken(user.getId(), user.getTenantId());
    String tenantSlug =
        user.getTenantId() == null
            ? null
            : tenants.findById(user.getTenantId()).map(Tenant::getSlug).orElse(null);
    return new Tokens(
        access,
        refresh,
        user.getId(),
        user.getTenantId(),
        tenantSlug,
        user.getFullName(),
        List.copyOf(user.getAuthorities()));
  }

  /**
   * Exchange a valid refresh token for a fresh access token, so the UI can keep a session alive
   * past the 15-minute access TTL without re-login. The user is re-loaded so a deactivated account
   * can't refresh its way back in.
   */
  public String refresh(String refreshToken) {
    io.jsonwebtoken.Claims claims;
    try {
      claims = jwtService.parse(refreshToken).getPayload();
    } catch (Exception e) {
      throw ApiException.unauthorized("Invalid or expired refresh token");
    }
    if (!JwtService.TYPE_REFRESH.equals(claims.get(JwtService.CLAIM_TOKEN_TYPE))) {
      throw ApiException.unauthorized("Not a refresh token");
    }
    User user =
        users
            .findById(claims.getSubject())
            .filter(u -> "ACTIVE".equals(u.getStatus()))
            .orElseThrow(() -> ApiException.unauthorized("Account is no longer active"));
    return jwtService.issueAccessToken(user.getId(), user.getTenantId(), user.getAuthorities());
  }
}
