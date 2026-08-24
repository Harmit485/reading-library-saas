package com.libraryapp.platform.email;

/** Thrown by {@link EmailSender} when a message could not be handed off to the mail server. */
public class EmailDeliveryException extends RuntimeException {

  public EmailDeliveryException(String message, Throwable cause) {
    super(message, cause);
  }
}
