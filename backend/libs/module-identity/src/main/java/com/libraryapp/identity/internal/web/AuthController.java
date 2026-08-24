package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.AuthService;
import com.libraryapp.identity.internal.PasswordResetService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public authentication endpoints. {@code /api/auth/**} is permit-all in security config; the
 * tokens returned gate everything else.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

  private final AuthService authService;
  private final PasswordResetService passwordResetService;

  public AuthController(AuthService authService, PasswordResetService passwordResetService) {
    this.authService = authService;
    this.passwordResetService = passwordResetService;
  }

  public record LoginRequest(@NotBlank String email, @NotBlank String password) {}

  public record LoginResponse(
      String accessToken,
      String refreshToken,
      String userId,
      String tenantId,
      String tenantSlug,
      String fullName,
      List<String> authorities) {}

  @PostMapping("/login")
  public LoginResponse login(@Valid @RequestBody LoginRequest request) {
    AuthService.Tokens t = authService.login(request.email(), request.password());
    return new LoginResponse(
        t.accessToken(),
        t.refreshToken(),
        t.userId(),
        t.tenantId(),
        t.tenantSlug(),
        t.fullName(),
        t.authorities());
  }

  public record RefreshRequest(@jakarta.validation.constraints.NotBlank String refreshToken) {}

  public record RefreshResponse(String accessToken) {}

  /** Exchange a refresh token for a new access token (see AuthService#refresh). */
  @PostMapping("/refresh")
  public RefreshResponse refresh(@Valid @RequestBody RefreshRequest request) {
    return new RefreshResponse(authService.refresh(request.refreshToken()));
  }

  public record ForgotPasswordRequest(@NotBlank @Email String email) {}

  /**
   * Always responds 202 whether or not the email exists — same enumeration-resistance principle
   * as {@code AuthService#login}. Also used to (re)send a tenant-owner invite link.
   */
  @PostMapping("/forgot-password")
  @ResponseStatus(HttpStatus.ACCEPTED)
  public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
    passwordResetService.requestReset(request.email());
  }

  public record ResetPasswordRequest(
      @NotBlank String token,
      @NotBlank @Size(min = 8, message = "password must be at least 8 characters")
          String newPassword) {}

  /** Consumes a reset or invite-acceptance link and sets the new password. */
  @PostMapping("/reset-password")
  public void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
    passwordResetService.resetPassword(request.token(), request.newPassword());
  }
}
