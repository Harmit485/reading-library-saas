package com.libraryapp.platform.tenant;

/**
 * Holds the current tenant for the executing thread. Set by {@link TenantResolutionFilter} on HTTP
 * requests, by a {@code TaskDecorator} on async threads, and by Kafka listeners (restored from the
 * event envelope). Always {@link #clear()} in a {@code finally} block so a pooled thread never
 * leaks one tenant's id into another tenant's work.
 */
public final class TenantContext {

  private static final ThreadLocal<String> CURRENT = new ThreadLocal<>();

  private TenantContext() {}

  public static void set(String tenantId) {
    CURRENT.set(tenantId);
  }

  /** The current tenant, or {@code null} if none is bound (e.g. public routes). */
  public static String get() {
    return CURRENT.get();
  }

  public static boolean isSet() {
    return CURRENT.get() != null;
  }

  /**
   * The current tenant, or throw if none is bound. Use in tenant-scoped code paths that must never
   * run without a tenant.
   */
  public static String require() {
    String tenantId = CURRENT.get();
    if (tenantId == null) {
      throw new IllegalStateException("No tenant bound to the current thread");
    }
    return tenantId;
  }

  public static void clear() {
    CURRENT.remove();
  }
}
