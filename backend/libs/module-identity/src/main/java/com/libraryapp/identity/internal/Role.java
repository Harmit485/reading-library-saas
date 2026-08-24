package com.libraryapp.identity.internal;

/**
 * Coarse roles. Each maps to a Spring Security authority ({@code ROLE_<name>}); fine-grained
 * permissions (PAYMENT_RECORD, EXPENSE_APPROVE, …) are layered on top in later milestones and
 * stored per user.
 */
public enum Role {
  SUPER_ADMIN,
  OWNER,
  STAFF,
  MEMBER;

  public String authority() {
    return "ROLE_" + name();
  }
}
