package com.libraryapp.notifications.domain;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface InboxRepository extends TenantAwareRepository<InboxMessage> {
  Page<InboxMessage> findByTenantId(String tenantId, Pageable pageable);

  Page<InboxMessage> findByTenantIdAndRecipientMemberId(
      String tenantId, String recipientMemberId, Pageable pageable);
}
