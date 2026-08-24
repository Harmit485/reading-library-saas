package com.libraryapp.events.payload;

import com.libraryapp.events.DomainEvent;

/**
 * Emitted when a payment is recorded (PAYMENT_EVENTS). Carries recipient info so the notification
 * service can send a receipt without calling back.
 */
public record PaymentRecorded(
    String memberId,
    String memberName,
    String mobile,
    String amount,
    String receiptNumber,
    String mode)
    implements DomainEvent {
  public static final String TYPE = "payment.recorded.v1";

  @Override
  public String type() {
    return TYPE;
  }
}
