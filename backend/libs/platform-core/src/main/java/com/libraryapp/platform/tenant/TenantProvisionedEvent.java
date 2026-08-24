package com.libraryapp.platform.tenant;

/**
 * Published (as an in-process Spring {@code ApplicationEvent}) right after a tenant is created, so
 * other modules can seed their own defaults without the identity module depending on them.
 * Listeners must set {@link TenantContext} to {@code tenantId} before writing tenant-scoped data.
 *
 * <p>This is the in-process analogue of the Kafka seam: if a module is later extracted, this
 * becomes a published Kafka event.
 */
public record TenantProvisionedEvent(String tenantId, String libCode, String name) {}
