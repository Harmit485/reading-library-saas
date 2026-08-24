package com.libraryapp.notifications.channel;

/**
 * A delivery channel (in-app / console / email / WhatsApp / SMS). Implementations are pluggable and
 * self-report whether they are enabled (configured). The dispatcher fans a {@link Notification} out
 * to every enabled channel.
 */
public interface NotificationChannel {

  /** Channel key, e.g. {@code "inapp"}, {@code "email"}, {@code "whatsapp"}. */
  String name();

  /** Whether this channel is configured and should be used. */
  default boolean enabled() {
    return true;
  }

  void send(Notification notification);
}
