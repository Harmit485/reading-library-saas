package com.libraryapp.marketing.internal;

import org.springframework.data.mongodb.repository.MongoRepository;

/** Global-by-id (id = tenantId). */
public interface PublicProfileRepository extends MongoRepository<PublicProfile, String> {}
