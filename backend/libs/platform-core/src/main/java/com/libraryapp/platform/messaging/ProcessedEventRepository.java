package com.libraryapp.platform.messaging;

import org.springframework.data.mongodb.repository.MongoRepository;

/** Plain (non-tenant-scoped) repository for the idempotency ledger. */
public interface ProcessedEventRepository extends MongoRepository<ProcessedEvent, String> {}
