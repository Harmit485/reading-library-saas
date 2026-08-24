package com.libraryapp.notifications.template;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import java.util.Optional;

public interface NotificationTemplateRepository
    extends TenantAwareRepository<NotificationTemplate> {
  List<NotificationTemplate> findByTenantId(String tenantId);

  Optional<NotificationTemplate> findByTenantIdAndEventType(String tenantId, String eventType);
}
