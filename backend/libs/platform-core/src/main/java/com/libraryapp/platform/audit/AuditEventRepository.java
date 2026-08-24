package com.libraryapp.platform.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

/**
 * Read side of the audit log. Writes never go through this repository — they use {@link
 * AuditService} (MongoTemplate insert) so there is no {@code save()} path that could overwrite an
 * existing event.
 */
public interface AuditEventRepository extends MongoRepository<AuditEvent, String> {

  Page<AuditEvent> findByTenantIdOrderByAtDesc(String tenantId, Pageable pageable);

  Page<AuditEvent> findByTenantIdAndActionOrderByAtDesc(
      String tenantId, String action, Pageable pageable);
}
