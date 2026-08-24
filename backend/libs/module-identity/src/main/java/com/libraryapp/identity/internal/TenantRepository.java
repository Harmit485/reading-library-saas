package com.libraryapp.identity.internal;

import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

/** Global repository for tenants (not tenant-scoped — this collection defines the tenants). */
public interface TenantRepository extends MongoRepository<Tenant, String> {

  Optional<Tenant> findBySlug(String slug);

  boolean existsBySlug(String slug);
}
