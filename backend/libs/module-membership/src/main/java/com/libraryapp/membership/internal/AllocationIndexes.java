package com.libraryapp.membership.internal;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.PartialIndexFilter;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Component;

/**
 * Creates the partial unique index that enforces "one ACTIVE allocation per (tenant, seat, shift)".
 * A partial filter is required so RELEASED allocations (history) don't count toward uniqueness —
 * this can't be expressed with the {@code @CompoundIndex} annotation, so it's built
 * programmatically.
 */
@Component
public class AllocationIndexes {

  private final MongoTemplate mongoTemplate;

  public AllocationIndexes(MongoTemplate mongoTemplate) {
    this.mongoTemplate = mongoTemplate;
  }

  @EventListener(ApplicationReadyEvent.class)
  public void ensureIndexes() {
    Index index =
        new Index()
            .named("active_seat_shift_uq")
            .on("tenantId", Sort.Direction.ASC)
            .on("seatId", Sort.Direction.ASC)
            .on("shiftId", Sort.Direction.ASC)
            .unique()
            .partial(PartialIndexFilter.of(Criteria.where("status").is(SeatAllocation.ACTIVE)));
    mongoTemplate.indexOps(SeatAllocation.class).ensureIndex(index);
  }
}
