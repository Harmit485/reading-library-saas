package com.libraryapp.platform.audit;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * An immutable, append-only record of a sensitive action (who did what, when, to which entity, with
 * before/after state). Written once via {@link AuditService} and never updated or deleted by the
 * application — the only supported mutation is insert. In production the Mongo user that the app
 * connects as should be granted insert/find but not update/remove on this collection, so
 * immutability is enforced by the database, not just convention (see SECURITY.md).
 *
 * <p>Deliberately exposes getters only: there is no public setter, so nothing in the codebase can
 * mutate a materialised audit event.
 */
@Document("audit_events")
@CompoundIndex(name = "tenant_at_idx", def = "{'tenantId': 1, 'at': -1}")
public class AuditEvent {

  @Id private String id;
  private String tenantId;
  private String actorUserId;
  private List<String> actorRoles;
  private String action;
  private String targetType;
  private String targetId;
  private Object before;
  private Object after;
  private String summary;
  private String ip;
  private Instant at;

  protected AuditEvent() {}

  AuditEvent(
      String tenantId,
      String actorUserId,
      List<String> actorRoles,
      String action,
      String targetType,
      String targetId,
      Object before,
      Object after,
      String summary,
      String ip,
      Instant at) {
    this.tenantId = tenantId;
    this.actorUserId = actorUserId;
    this.actorRoles = actorRoles;
    this.action = action;
    this.targetType = targetType;
    this.targetId = targetId;
    this.before = before;
    this.after = after;
    this.summary = summary;
    this.ip = ip;
    this.at = at;
  }

  public String getId() {
    return id;
  }

  public String getTenantId() {
    return tenantId;
  }

  public String getActorUserId() {
    return actorUserId;
  }

  public List<String> getActorRoles() {
    return actorRoles;
  }

  public String getAction() {
    return action;
  }

  public String getTargetType() {
    return targetType;
  }

  public String getTargetId() {
    return targetId;
  }

  public Object getBefore() {
    return before;
  }

  public Object getAfter() {
    return after;
  }

  public String getSummary() {
    return summary;
  }

  public String getIp() {
    return ip;
  }

  public Instant getAt() {
    return at;
  }
}
