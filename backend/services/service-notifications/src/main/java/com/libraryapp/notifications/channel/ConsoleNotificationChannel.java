package com.libraryapp.notifications.channel;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Logs the notification — handy in dev. */
@Component
public class ConsoleNotificationChannel implements NotificationChannel {

  private static final Logger log = LoggerFactory.getLogger(ConsoleNotificationChannel.class);

  @Override
  public String name() {
    return "console";
  }

  @Override
  public void send(Notification n) {
    log.info(
        "[notify tenant={} to={}] {} — {}",
        n.tenantId(),
        n.recipientContact(),
        n.title(),
        n.body());
  }
}
