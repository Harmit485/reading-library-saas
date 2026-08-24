/**
 * INTERNAL implementation of the library module — Library configuration — rooms, seats, shifts,
 * plans.
 *
 * <p>Nothing outside this module may import from this package. Entities, repositories, and service
 * implementations live here. Cross-module access goes through {@code com.libraryapp.library.api}
 * only.
 *
 * <p>Enforced by {@code ModuleBoundaryTest} (ArchUnit).
 */
package com.libraryapp.library.internal;
