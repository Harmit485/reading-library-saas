/**
 * INTERNAL implementation of the identity module — Identity & access — tenants, users, roles,
 * permissions, auth.
 *
 * <p>Nothing outside this module may import from this package. Entities, repositories, and service
 * implementations live here. Cross-module access goes through {@code com.libraryapp.identity.api}
 * only.
 *
 * <p>Enforced by {@code ModuleBoundaryTest} (ArchUnit).
 */
package com.libraryapp.identity.internal;
