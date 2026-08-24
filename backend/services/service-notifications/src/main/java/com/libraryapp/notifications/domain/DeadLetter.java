package com.libraryapp.notifications.domain;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** A notification event that exhausted its retries — kept for owner visibility. */
@Document("dead_letters")
@CompoundIndex(name = "tenant_created_idx", def = "{'tenantId': 1, 'createdAt': -1}")
public class DeadLetter {

  @Id private String id;
  private String tenantId;
  private String topic;
  private String payload;
  private String error;
  private Instant createdAt;

  public DeadLetter() {}

  public DeadLetter(
      String tenantId, String topic, String payload, String error, Instant createdAt) {
    this.tenantId = tenantId;
    this.topic = topic;
    this.payload = payload;
    this.error = error;
    this.createdAt = createdAt;
  }

  public String getId() {
    return id;
  }

  public String getTenantId() {
    return tenantId;
  }

  public String getTopic() {
    return topic;
  }

  public String getPayload() {
    return payload;
  }

  public String getError() {
    return error;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
