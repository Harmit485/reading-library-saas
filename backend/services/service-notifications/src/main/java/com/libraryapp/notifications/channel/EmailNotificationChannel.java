package com.libraryapp.notifications.channel;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Email adapter. A real SMTP implementation plugs in here; until configured it is disabled and only
 * logs, so the interface/wiring is proven without an external dependency.
 */
@Component
public class EmailNotificationChannel implements NotificationChannel {

  private static final Logger log = LoggerFactory.getLogger(EmailNotificationChannel.class);
  private final boolean enabled;

  public EmailNotificationChannel(@Value("${app.notify.email.enabled:false}") boolean enabled) {
    this.enabled = enabled;
  }

  @Override
  public String name() {
    return "email";
  }

  @Override
  public boolean enabled() {
    return enabled;
  }

  @Override
  public void send(Notification n) {
    log.info("[email -> {}] {} — {}", n.recipientContact(), n.title(), n.body());
  }
}
