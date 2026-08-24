package com.libraryapp.platform.security;

/**
 * Coarse role name constants for {@code @PreAuthorize} SpEL expressions, which need a
 * compile-time-visible {@code String} constant — not the module-identity {@code Role} enum, since
 * platform-core depends on no domain module and cannot see it. Kept in sync with {@code
 * com.libraryapp.identity.internal.Role} by module-identity's RoleConstantsSyncTest.
 */
public final class Roles {
  public static final String SUPER_ADMIN = "SUPER_ADMIN";
  public static final String OWNER = "OWNER";
  public static final String STAFF = "STAFF";
  public static final String MEMBER = "MEMBER";

  private Roles() {}
}
