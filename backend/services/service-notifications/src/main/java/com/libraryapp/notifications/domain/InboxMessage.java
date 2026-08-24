package com.libraryapp.notifications.domain;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** An in-app notification stored for a recipient. */
@Document("inbox_messages")
@CompoundIndex(
    name = "tenant_recipient_created_idx",
    def = "{'tenantId': 1, 'recipientMemberId': 1, 'createdAt': -1}")
public class InboxMessage extends TenantAwareDocument {

  private String recipientMemberId;
  private String recipientContact;
  private String eventType;
  private String title;
  private String body;
  private boolean read;

  public InboxMessage() {}

  public InboxMessage(
      String recipientMemberId,
      String recipientContact,
      String eventType,
      String title,
      String body) {
    this.recipientMemberId = recipientMemberId;
    this.recipientContact = recipientContact;
    this.eventType = eventType;
    this.title = title;
    this.body = body;
  }

  public String getRecipientMemberId() {
    return recipientMemberId;
  }

  public String getRecipientContact() {
    return recipientContact;
  }

  public String getEventType() {
    return eventType;
  }

  public String getTitle() {
    return title;
  }

  public String getBody() {
    return body;
  }

  public boolean isRead() {
    return read;
  }

  public void setRead(boolean read) {
    this.read = read;
  }
}
