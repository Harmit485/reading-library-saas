package com.libraryapp.notifications.template;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** A tenant's override of the built-in template for an event type. */
@Document("notification_templates")
@CompoundIndex(name = "tenant_event_uq", def = "{'tenantId': 1, 'eventType': 1}", unique = true)
public class NotificationTemplate extends TenantAwareDocument {

  private String eventType;
  private String title;
  private String body;

  public NotificationTemplate() {}

  public NotificationTemplate(String eventType, String title, String body) {
    this.eventType = eventType;
    this.title = title;
    this.body = body;
  }

  public String getEventType() {
    return eventType;
  }

  public void setEventType(String eventType) {
    this.eventType = eventType;
  }

  public String getTitle() {
    return title;
  }

  public void setTitle(String title) {
    this.title = title;
  }

  public String getBody() {
    return body;
  }

  public void setBody(String body) {
    this.body = body;
  }
}
