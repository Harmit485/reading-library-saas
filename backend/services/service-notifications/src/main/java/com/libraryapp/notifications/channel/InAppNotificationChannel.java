package com.libraryapp.notifications.channel;

import com.libraryapp.notifications.domain.InboxService;
import org.springframework.stereotype.Component;

/** Always-on in-app inbox channel. */
@Component
public class InAppNotificationChannel implements NotificationChannel {

  private final InboxService inbox;

  public InAppNotificationChannel(InboxService inbox) {
    this.inbox = inbox;
  }

  @Override
  public String name() {
    return "inapp";
  }

  @Override
  public void send(Notification n) {
    inbox.save(n.recipientMemberId(), n.recipientContact(), n.eventType(), n.title(), n.body());
  }
}
