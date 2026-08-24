package com.libraryapp.core.migration;

import io.mongock.api.annotations.ChangeUnit;
import io.mongock.api.annotations.Execution;
import io.mongock.api.annotations.RollbackExecution;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;

/**
 * Baseline migration. Adds the (tenantId, action, at) index that backs the action-filtered audit
 * query — the {@code @CompoundIndex} on the document only covers (tenantId, at). Kept idempotent
 * (ensureIndex is a no-op if it already exists) so it is safe on a database that predates Mongock.
 *
 * <p>This is the first real Mongock change unit; going forward, all schema/index changes ship as
 * ordered change units rather than ad-hoc {@code ApplicationReadyEvent} listeners, so every
 * environment migrates identically and the history is auditable in the {@code mongockChangeLog}
 * collection.
 */
@ChangeUnit(id = "001-baseline-audit-index", order = "001", author = "platform")
public class V001BaselineIndexes {

  private static final String AUDIT_COLLECTION = "audit_events";
  private static final String INDEX_NAME = "tenant_action_at_idx";

  @Execution
  public void execute(MongoTemplate mongoTemplate) {
    Index index =
        new Index()
            .named(INDEX_NAME)
            .on("tenantId", Sort.Direction.ASC)
            .on("action", Sort.Direction.ASC)
            .on("at", Sort.Direction.DESC);
    mongoTemplate.indexOps(AUDIT_COLLECTION).ensureIndex(index);
  }

  @RollbackExecution
  public void rollback(MongoTemplate mongoTemplate) {
    mongoTemplate.indexOps(AUDIT_COLLECTION).dropIndex(INDEX_NAME);
  }
}
