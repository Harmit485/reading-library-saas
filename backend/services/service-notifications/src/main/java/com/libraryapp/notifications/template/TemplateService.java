package com.libraryapp.notifications.template;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.ArrayList;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Resolves the effective template for an event type: a tenant override if one exists, otherwise the
 * built-in default. No seeding — defaults are code, so a tenant works immediately and only stores
 * what it changes.
 */
@Service
public class TemplateService {

  private final NotificationTemplateRepository repository;

  public TemplateService(NotificationTemplateRepository repository) {
    this.repository = repository;
  }

  public record ResolvedTemplate(String eventType, String title, String body, boolean customised) {}

  public ResolvedTemplate resolve(String tenantId, String eventType) {
    return repository
        .findByTenantIdAndEventType(tenantId, eventType)
        .map(t -> new ResolvedTemplate(eventType, t.getTitle(), t.getBody(), true))
        .orElseGet(
            () -> {
              TemplateDefaults.Template d = TemplateDefaults.DEFAULTS.get(eventType);
              if (d == null) {
                return new ResolvedTemplate(eventType, eventType, "{{name}}", false);
              }
              return new ResolvedTemplate(eventType, d.title(), d.body(), false);
            });
  }

  /** All known event types with their effective (default-or-override) template. */
  public List<ResolvedTemplate> list() {
    String tenant = TenantContext.require();
    List<ResolvedTemplate> out = new ArrayList<>();
    for (String eventType : TemplateDefaults.DEFAULTS.keySet()) {
      out.add(resolve(tenant, eventType));
    }
    return out;
  }

  public ResolvedTemplate saveOverride(String eventType, String title, String body) {
    if (!TemplateDefaults.DEFAULTS.containsKey(eventType)) {
      throw ApiException.badRequest("Unknown event type: " + eventType);
    }
    String tenant = TenantContext.require();
    NotificationTemplate t =
        repository
            .findByTenantIdAndEventType(tenant, eventType)
            .orElseGet(() -> new NotificationTemplate(eventType, title, body));
    t.setTitle(title);
    t.setBody(body);
    try {
      repository.save(t);
    } catch (DuplicateKeyException race) {
      // Two concurrent first-time overrides for the same event type — retry as an
      // update against the row the other request just inserted, instead of a 500.
      NotificationTemplate existing =
          repository.findByTenantIdAndEventType(tenant, eventType).orElseThrow(() -> race);
      existing.setTitle(title);
      existing.setBody(body);
      repository.save(existing);
    }
    return new ResolvedTemplate(eventType, title, body, true);
  }
}
