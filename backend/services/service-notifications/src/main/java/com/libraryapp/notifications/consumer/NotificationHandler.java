package com.libraryapp.notifications.consumer;

import com.libraryapp.notifications.channel.Notification;
import com.libraryapp.notifications.template.TemplateEngine;
import com.libraryapp.notifications.template.TemplateService;
import com.libraryapp.platform.messaging.IdempotencyService;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * The shared notification pipeline: dedupe on eventId (at-least-once delivery), restore the tenant,
 * resolve + render the template, and dispatch to channels. Consumers just parse their topic's
 * payload and call this.
 */
@Service
public class NotificationHandler {

  private static final String CONSUMER = "notification-service";

  private final IdempotencyService idempotency;
  private final TemplateService templates;
  private final TemplateEngine engine;
  private final NotificationDispatcher dispatcher;

  public NotificationHandler(
      IdempotencyService idempotency,
      TemplateService templates,
      TemplateEngine engine,
      NotificationDispatcher dispatcher) {
    this.idempotency = idempotency;
    this.templates = templates;
    this.engine = engine;
    this.dispatcher = dispatcher;
  }

  public void handle(
      String eventId,
      String tenantId,
      String eventType,
      String recipientMemberId,
      String recipientContact,
      Map<String, String> vars) {
    if (!idempotency.firstTime(eventId, CONSUMER)) {
      return;
    }
    TenantContext.set(tenantId);
    try {
      TemplateService.ResolvedTemplate tpl = templates.resolve(tenantId, eventType);
      String title = engine.render(tpl.title(), vars);
      String body = engine.render(tpl.body(), vars);
      dispatcher.dispatch(
          new Notification(tenantId, eventType, recipientMemberId, recipientContact, title, body));
    } finally {
      TenantContext.clear();
    }
  }
}
