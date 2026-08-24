package com.libraryapp.platform.common;

import com.libraryapp.platform.tenant.TenantContext;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/**
 * Gap-free, per-tenant sequences (membership IDs, receipt numbers, …). Uses an atomic {@code
 * findAndModify($inc)} upsert so concurrent callers never get the same number and no values are
 * skipped — the two guarantees a naive {@code count()+1} cannot make.
 */
@Service
public class SequenceGenerator {

  private final MongoTemplate mongoTemplate;

  public SequenceGenerator(MongoTemplate mongoTemplate) {
    this.mongoTemplate = mongoTemplate;
  }

  /**
   * @return the next value in the current tenant's {@code name} sequence (starts at 1).
   */
  public long next(String name) {
    String id = TenantContext.require() + ":" + name;
    Counter counter =
        mongoTemplate.findAndModify(
            Query.query(Criteria.where("_id").is(id)),
            new Update().inc("value", 1),
            FindAndModifyOptions.options().returnNew(true).upsert(true),
            Counter.class);
    return counter == null ? 1 : counter.getValue();
  }

  @Document("sequences")
  static class Counter {
    @Id private String id;
    private long value;

    public long getValue() {
      return value;
    }
  }
}
