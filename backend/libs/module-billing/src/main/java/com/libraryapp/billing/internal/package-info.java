/**
 * INTERNAL implementation of the billing module — Billing — payments, receipts, dues, refunds.
 *
 * <p>Nothing outside this module may import from this package. Entities, repositories, and service
 * implementations live here. Cross-module access goes through {@code com.libraryapp.billing.api}
 * only.
 *
 * <p>Enforced by {@code ModuleBoundaryTest} (ArchUnit).
 */
package com.libraryapp.billing.internal;
