package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.UserSelfService;
import com.libraryapp.platform.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Self-service profile endpoints — every tenant role (owner/staff/member) has one of these. */
@RestController
@RequestMapping("/api/users/me")
public class UserController {

  private final UserSelfService userSelfService;

  public UserController(UserSelfService userSelfService) {
    this.userSelfService = userSelfService;
  }

  @GetMapping
  public UserSelfService.Profile me(@AuthenticationPrincipal AuthenticatedUser user) {
    return userSelfService.me(user.userId());
  }

  public record UpdateProfileRequest(@NotBlank String fullName, String phone) {}

  @PutMapping
  public UserSelfService.Profile update(
      @Valid @RequestBody UpdateProfileRequest request,
      @AuthenticationPrincipal AuthenticatedUser user) {
    return userSelfService.updateProfile(user.userId(), request.fullName(), request.phone());
  }

  public record ChangePasswordRequest(
      @NotBlank String currentPassword,
      @NotBlank @Size(min = 8, message = "password must be at least 8 characters")
          String newPassword) {}

  @PostMapping("/change-password")
  public void changePassword(
      @Valid @RequestBody ChangePasswordRequest request,
      @AuthenticationPrincipal AuthenticatedUser user) {
    userSelfService.changePassword(user.userId(), request.currentPassword(), request.newPassword());
  }
}
