package com.libraryapp.notifications.channel;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * WhatsApp adapter over Meta's (free-to-use) Cloud API — no per-message cost from Meta for a
 * developer/test setup (a test number + up to 5 verified recipients), disabled until configured.
 *
 * <p>Sends a plain-text message, which Meta only delivers within an open 24-hour customer-service
 * window (the member messaged the library's WhatsApp number recently) or to a verified test
 * recipient. Business-initiated messages outside that window (e.g. an unprompted payment
 * confirmation) require a Meta-approved message template instead — that's a manual approval step in
 * Meta Business Manager, not something this code can satisfy on its own.
 */
@Component
public class WhatsAppNotificationChannel implements NotificationChannel {

  private static final Logger log = LoggerFactory.getLogger(WhatsAppNotificationChannel.class);

  private final boolean enabled;
  private final String phoneNumberId;
  private final String defaultCountryCode;
  private final RestClient restClient;

  public WhatsAppNotificationChannel(
      @Value("${app.notify.whatsapp.enabled:false}") boolean enabled,
      @Value("${app.notify.whatsapp.phone-number-id:}") String phoneNumberId,
      @Value("${app.notify.whatsapp.access-token:}") String accessToken,
      @Value("${app.notify.whatsapp.api-version:v20.0}") String apiVersion,
      @Value("${app.notify.whatsapp.default-country-code:91}") String defaultCountryCode) {
    this.enabled = enabled;
    this.phoneNumberId = phoneNumberId;
    this.defaultCountryCode = defaultCountryCode;
    this.restClient =
        RestClient.builder()
            .baseUrl("https://graph.facebook.com/" + apiVersion)
            .defaultHeader("Authorization", "Bearer " + accessToken)
            .build();
  }

  @Override
  public String name() {
    return "whatsapp";
  }

  @Override
  public boolean enabled() {
    return enabled;
  }

  @Override
  public void send(Notification n) {
    try {
      restClient
          .post()
          .uri("/{phoneNumberId}/messages", phoneNumberId)
          .contentType(MediaType.APPLICATION_JSON)
          .body(
              Map.of(
                  "messaging_product",
                  "whatsapp",
                  "to",
                  toWhatsAppNumber(n.recipientContact()),
                  "type",
                  "text",
                  "text",
                  Map.of("body", n.body())))
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientException e) {
      log.error("WhatsApp send failed for {}: {}", n.recipientContact(), e.getMessage());
      throw e; // bubbles to the consumer's retry/DLT, same contract as every other channel
    }
  }

  /** Meta expects digits only with a country code, e.g. "919876543210" — no "+", no spaces. */
  private String toWhatsAppNumber(String rawContact) {
    String digits = rawContact == null ? "" : rawContact.replaceAll("[^0-9]", "");
    return digits.length() == 10 ? defaultCountryCode + digits : digits;
  }
}
