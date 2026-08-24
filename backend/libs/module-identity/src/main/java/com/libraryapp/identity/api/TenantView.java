package com.libraryapp.identity.api;

/** Read-only tenant projection for other modules (marketing public page). */
public record TenantView(
    String id, String slug, String name, String libCode, String status, boolean hasLogo) {}
