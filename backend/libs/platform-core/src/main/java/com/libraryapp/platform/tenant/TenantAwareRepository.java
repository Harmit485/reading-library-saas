package com.libraryapp.platform.tenant;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.repository.NoRepositoryBean;

/**
 * Base repository every tenant-scoped repository must extend. Backed by {@link
 * TenantAwareMongoRepositoryImpl}, which appends the current {@code tenantId} to CRUD operations
 * and stamps it on save.
 *
 * <p>ArchUnit (in service-core) fails the build if a repository over a {@link TenantAwareDocument}
 * extends plain {@code MongoRepository} instead of this — so tenant scoping cannot be bypassed by
 * accident.
 *
 * @param <T> a tenant-scoped document type
 */
@NoRepositoryBean
public interface TenantAwareRepository<T extends TenantAwareDocument>
    extends MongoRepository<T, String> {}
