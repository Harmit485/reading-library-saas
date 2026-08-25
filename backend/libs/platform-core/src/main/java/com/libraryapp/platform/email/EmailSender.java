package com.libraryapp.platform.email;

/**
 * Port for transactional email (password reset, tenant-owner invites). Deliberately separate from
 * the Kafka-driven notification pipeline in service-notifications, which is for async domain-event
 * templates (member joined, dues reminder, ...) — these sends are synchronous and tied directly to
 * a security-sensitive action, so they can't wait on an event-bus round trip.
 *
 * <p>The implementation ({@code SmtpEmailSender} in service-core) talks to any SMTP server —
 * Mailpit locally, SES/SendGrid/Mailgun's SMTP endpoint in prod — via {@code spring.mail.*}, so
 * swapping providers is a config change, not a code change.
 */
public interface EmailSender {

  /**
   * @throws EmailDeliveryException if the message could not be handed off to the mail server.
   */
  void send(String to, String subject, String htmlBody);
}
