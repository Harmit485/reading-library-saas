package com.libraryapp.notifications.domain;

import com.libraryapp.platform.tenant.TenantContext;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class InboxService {

  private final InboxRepository inbox;

  public InboxService(InboxRepository inbox) {
    this.inbox = inbox;
  }

  public InboxMessage save(
      String recipientMemberId,
      String recipientContact,
      String eventType,
      String title,
      String body) {
    return inbox.save(
        new InboxMessage(recipientMemberId, recipientContact, eventType, title, body));
  }

  /**
   * Today only staff/owner logins reach this (no member-facing login exists yet), so an unfiltered,
   * tenant-wide feed is the intended admin view. {@code recipientMemberId} lets a caller narrow to
   * one member's messages — and MUST be made mandatory (never optional) the moment a member-facing
   * login exists, so one member can never list another's notifications.
   */
  public Page<InboxMessage> list(String recipientMemberId, int page, int size) {
    String tenant = TenantContext.require();
    PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
    return recipientMemberId != null
        ? inbox.findByTenantIdAndRecipientMemberId(tenant, recipientMemberId, pageable)
        : inbox.findByTenantId(tenant, pageable);
  }
}
