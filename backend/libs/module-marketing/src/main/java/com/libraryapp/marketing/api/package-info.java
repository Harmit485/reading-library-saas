/**
 * PUBLIC API of the marketing module — Marketing — success gallery, public page, leads.
 *
 * <p>This package is the ONLY surface other modules may import. Expose beans, DTOs, and events
 * here. Everything a sibling module needs must be reachable from this package; if it isn't public
 * here, it isn't callable from outside.
 *
 * <p>Enforced by {@code ModuleBoundaryTest} (ArchUnit).
 */
package com.libraryapp.marketing.api;
