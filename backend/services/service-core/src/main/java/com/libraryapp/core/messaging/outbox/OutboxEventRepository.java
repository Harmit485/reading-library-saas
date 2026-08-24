package com.libraryapp.core.messaging.outbox;

import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

/** Global (not tenant-scoped) — {@link OutboxRelay} delivers events for every tenant. */
public interface OutboxEventRepository extends MongoRepository<OutboxEvent, String> {

  List<OutboxEvent> findByStatusOrderByCreatedAtAsc(OutboxStatus status, Pageable pageable);
}
