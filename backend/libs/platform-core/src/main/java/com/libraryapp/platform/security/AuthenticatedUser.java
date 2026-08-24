package com.libraryapp.platform.security;

import java.util.List;

/**
 * Principal placed in the SecurityContext for an authenticated request, built purely from JWT
 * claims (no per-request DB lookup — the token is the source of truth). {@code tenantId} is null
 * for the platform super-admin.
 */
public record AuthenticatedUser(String userId, String tenantId, List<String> authorities) {}
