package com.libraryapp.analytics.readmodel;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * CQRS read model: the running member count per tenant, maintained by consuming domain events. The
 * document {@code _id} is the {@code tenantId}, so reads and atomic {@code $inc} upserts are
 * naturally tenant-scoped. This is the read side — it never touches the core service's write
 * database.
 */
@Document("read_member_counts")
public class MemberCount {

  @Id private String id; // == tenantId
  private String tenantId;
  private long totalMembers;

  public String getId() {
    return id;
  }

  public String getTenantId() {
    return tenantId;
  }

  public long getTotalMembers() {
    return totalMembers;
  }
}
