package com.libraryapp.core.email;

import com.libraryapp.platform.email.EmailDeliveryException;
import com.libraryapp.platform.email.EmailSender;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/**
 * SMTP-backed {@link EmailSender}. Works against any SMTP server purely via {@code spring.mail.*}
 * env vars (Mailpit locally, SES/SendGrid/Mailgun/Postmark's SMTP endpoint in prod) — no
 * provider-specific SDK.
 */
@Service
public class SmtpEmailSender implements EmailSender {

  private final JavaMailSender mailSender;
  private final String fromAddress;

  public SmtpEmailSender(
      JavaMailSender mailSender,
      @Value("${app.email.from:no-reply@libraryapp.com}") String fromAddress) {
    this.mailSender = mailSender;
    this.fromAddress = fromAddress;
  }

  @Override
  public void send(String to, String subject, String htmlBody) {
    try {
      MimeMessage message = mailSender.createMimeMessage();
      MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
      helper.setFrom(fromAddress);
      helper.setTo(to);
      helper.setSubject(subject);
      helper.setText(htmlBody, true);
      mailSender.send(message);
    } catch (MessagingException | MailException e) {
      throw new EmailDeliveryException("Failed to send email to " + to, e);
    }
  }
}
