package com.libraryapp.platform.audit;

/**
 * Canonical action names for the audit log. Kept as constants (not an enum) so domain modules can
 * reference them without a compile-time dependency direction problem, and so new actions can be
 * added by any module.
 */
public final class AuditActions {

  private AuditActions() {}

  public static final String PAYMENT_RECORDED = "PAYMENT_RECORDED";
  public static final String REFUND_ISSUED = "REFUND_ISSUED";
  public static final String SUBSCRIPTION_CANCELLED = "SUBSCRIPTION_CANCELLED";
  public static final String SUBSCRIPTION_EXPIRED = "SUBSCRIPTION_EXPIRED";
  public static final String MEMBER_DELETED = "MEMBER_DELETED";
  public static final String MEMBER_ERASED = "MEMBER_ERASED";
  public static final String ID_PROOF_REVEALED = "ID_PROOF_REVEALED";
  public static final String TENANT_CREATED = "TENANT_CREATED";
  public static final String USER_CREATED = "USER_CREATED";
  public static final String OWNER_INVITED = "OWNER_INVITED";
  public static final String PASSWORD_RESET_REQUESTED = "PASSWORD_RESET_REQUESTED";
  public static final String PASSWORD_RESET_COMPLETED = "PASSWORD_RESET_COMPLETED";
  public static final String PASSWORD_CHANGED = "PASSWORD_CHANGED";
  public static final String TENANT_UPDATED = "TENANT_UPDATED";
  public static final String OWNER_ID_PROOF_REVEALED = "OWNER_ID_PROOF_REVEALED";
  public static final String TENANT_VERIFICATION_UPDATED = "TENANT_VERIFICATION_UPDATED";
}
