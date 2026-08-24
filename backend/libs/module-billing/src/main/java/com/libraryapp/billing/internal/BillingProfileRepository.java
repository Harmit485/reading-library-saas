package com.libraryapp.billing.internal;

import org.springframework.data.mongodb.repository.MongoRepository;

/** Global-by-id (id = tenantId) profile store. */
public interface BillingProfileRepository extends MongoRepository<BillingProfile, String> {}
