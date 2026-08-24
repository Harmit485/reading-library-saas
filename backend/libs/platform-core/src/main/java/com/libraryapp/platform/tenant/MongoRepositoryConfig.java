package com.libraryapp.platform.tenant;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;
import org.springframework.data.mongodb.repository.config.EnableMongoRepositories;

/**
 * Wires the tenant-aware repository base for every service that scans platform-core, and enables
 * auditing so {@code @CreatedDate}/ {@code @LastModifiedDate} on {@link TenantAwareDocument} are
 * populated.
 *
 * <p>One base class ({@link TenantAwareMongoRepositoryImpl}) serves all repositories under {@code
 * com.libraryapp}; it scopes tenant-aware documents and leaves global ones (Tenant, User) alone.
 */
@Configuration
@EnableMongoAuditing
@EnableMongoRepositories(
    basePackages = "com.libraryapp",
    repositoryBaseClass = TenantAwareMongoRepositoryImpl.class)
public class MongoRepositoryConfig {}
