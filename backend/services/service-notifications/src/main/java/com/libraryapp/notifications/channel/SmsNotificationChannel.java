package com.libraryapp.notifications.channel;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** SMS adapter (MSG91 / TextLocal). Pluggable stub — disabled until configured. */
@Component
public class SmsNotificationChannel implements NotificationChannel {

  private static final Logger log = LoggerFactory.getLogger(SmsNotificationChannel.class);
  private final boolean enabled;

  public SmsNotificationChannel(@Value("${app.notify.sms.enabled:false}") boolean enabled) {
    this.enabled = enabled;
  }

  @Override
  public String name() {
    return "sms";
  }

  @Override
  public boolean enabled() {
    return enabled;
  }

  @Override
  public void send(Notification n) {
    log.info("[sms -> {}] would send: {}", n.recipientContact(), n.body());
  }
}
