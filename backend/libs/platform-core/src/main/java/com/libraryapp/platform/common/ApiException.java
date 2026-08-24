package com.libraryapp.platform.common;

import org.springframework.http.HttpStatus;

/**
 * Base for domain exceptions that map to an HTTP status. Subclasses set the status; {@link
 * com.libraryapp.platform.common.GlobalExceptionHandler} renders them uniformly.
 */
public class ApiException extends RuntimeException {

  private final HttpStatus status;

  public ApiException(HttpStatus status, String message) {
    super(message);
    this.status = status;
  }

  public ApiException(HttpStatus status, String message, Throwable cause) {
    super(message, cause);
    this.status = status;
  }

  public HttpStatus status() {
    return status;
  }

  public static ApiException notFound(String message) {
    return new ApiException(HttpStatus.NOT_FOUND, message);
  }

  public static ApiException conflict(String message) {
    return new ApiException(HttpStatus.CONFLICT, message);
  }

  public static ApiException badRequest(String message) {
    return new ApiException(HttpStatus.BAD_REQUEST, message);
  }

  public static ApiException unauthorized(String message) {
    return new ApiException(HttpStatus.UNAUTHORIZED, message);
  }

  /** A server-side technical failure (PDF/QR generation, crypto, etc.) — always 500. */
  public static ApiException internal(String message) {
    return new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, message);
  }

  public static ApiException internal(String message, Throwable cause) {
    return new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, message, cause);
  }
}
