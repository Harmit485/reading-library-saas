package com.libraryapp.notifications.consumer;

import com.libraryapp.notifications.channel.Notification;
import com.libraryapp.notifications.channel.NotificationChannel;
import java.util.List;
import org.springframework.stereotype.Service;

/** Fans a notification out to every enabled channel. */
@Service
public class NotificationDispatcher {

  private final List<NotificationChannel> channels;

  public NotificationDispatcher(List<NotificationChannel> channels) {
    this.channels = channels;
  }

  public void dispatch(Notification notification) {
    for (NotificationChannel channel : channels) {
      if (channel.enabled()) {
        channel.send(notification); // a throw here bubbles to the consumer's retry/DLT
      }
    }
  }
}
