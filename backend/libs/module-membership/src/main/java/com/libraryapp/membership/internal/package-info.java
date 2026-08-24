/**
 * INTERNAL implementation of the membership module — Membership — students, KYC, subscriptions,
 * allocations, waitlist.
 *
 * <p>Nothing outside this module may import from this package. Entities, repositories, and service
 * implementations live here. Cross-module access goes through {@code com.libraryapp.membership.api}
 * only.
 *
 * <p>Enforced by {@code ModuleBoundaryTest} (ArchUnit).
 */
package com.libraryapp.membership.internal;
