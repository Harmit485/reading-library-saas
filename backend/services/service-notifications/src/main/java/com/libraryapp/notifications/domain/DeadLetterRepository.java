package com.libraryapp.notifications.domain;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

/** Plain repo — DLT records carry their tenantId as a field (no request context). */
public interface DeadLetterRepository extends MongoRepository<DeadLetter, String> {
  List<DeadLetter> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
