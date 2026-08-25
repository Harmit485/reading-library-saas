package com.libraryapp.platform.common;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Renders exceptions as a uniform JSON body across all services. Keeps stack traces and internal
 * messages out of responses; logs the detail server-side.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  public record ErrorBody(
      Instant timestamp,
      int status,
      String error,
      String message,
      Map<String, List<String>> fieldErrors) {}

  @ExceptionHandler(ValidationException.class)
  public ResponseEntity<ErrorBody> handleValidation(ValidationException ex) {
    log.warn("Validation failed: {} fieldErrors={}", ex.getMessage(), ex.fieldErrors());
    return build(ex.status(), ex.getMessage(), ex.fieldErrors());
  }

  @ExceptionHandler(ApiException.class)
  public ResponseEntity<ErrorBody> handleApi(ApiException ex) {
    if (ex.status().is5xxServerError()) {
      log.error("Internal error", ex);
      return build(ex.status(), "Something went wrong", null);
    }
    log.warn("{}: {}", ex.status(), ex.getMessage());
    return build(ex.status(), ex.getMessage(), null);
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ErrorBody> handleMethodArgumentNotValid(
      MethodArgumentNotValidException ex) {
    Map<String, List<String>> fieldErrors = new LinkedHashMap<>();
    for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
      fieldErrors
          .computeIfAbsent(fe.getField(), k -> new ArrayList<>())
          .add(fe.getDefaultMessage());
    }
    log.warn("Validation failed: fieldErrors={}", fieldErrors);
    return build(HttpStatus.BAD_REQUEST, "Validation failed", fieldErrors);
  }

  /**
   * {@code @Validated} method-parameter constraints (e.g. {@code @Min}/{@code @Max} on a
   * {@code @RequestParam}) fail with this instead of {@link MethodArgumentNotValidException}, which
   * only covers {@code @Valid @RequestBody}.
   */
  @ExceptionHandler(ConstraintViolationException.class)
  public ResponseEntity<ErrorBody> handleConstraintViolation(ConstraintViolationException ex) {
    Map<String, List<String>> fieldErrors = new LinkedHashMap<>();
    for (ConstraintViolation<?> violation : ex.getConstraintViolations()) {
      String path = violation.getPropertyPath().toString();
      String field = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
      fieldErrors.computeIfAbsent(field, k -> new ArrayList<>()).add(violation.getMessage());
    }
    log.warn("Validation failed: fieldErrors={}", fieldErrors);
    return build(HttpStatus.BAD_REQUEST, "Validation failed", fieldErrors);
  }

  /**
   * {@code @PreAuthorize} denials throw this (Spring Security 6's {@code
   * AuthorizationDeniedException} is a subtype) — without this handler it fell through to the
   * generic 500 handler below instead of a 403, the same class of bug {@link
   * #handleMethodArgumentNotValid} fixes for bean validation.
   */
  @ExceptionHandler(AccessDeniedException.class)
  public ResponseEntity<ErrorBody> handleAccessDenied(AccessDeniedException ex) {
    log.warn("Access denied: {}", ex.getMessage());
    return build(HttpStatus.FORBIDDEN, "Access denied", null);
  }

  @ExceptionHandler(IllegalStateException.class)
  public ResponseEntity<ErrorBody> handleIllegalState(IllegalStateException ex) {
    // e.g. cross-tenant write blocked, or no tenant bound.
    log.warn("Illegal state: {}", ex.getMessage());
    return build(HttpStatus.BAD_REQUEST, ex.getMessage(), null);
  }

  /** A multipart upload exceeded {@code spring.servlet.multipart.max-file/request-size}. */
  @ExceptionHandler(MaxUploadSizeExceededException.class)
  public ResponseEntity<ErrorBody> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
    log.warn("Upload too large: {}", ex.getMessage());
    return build(HttpStatus.PAYLOAD_TOO_LARGE, "The uploaded file is too large.", null);
  }

  /**
   * Unparseable JSON body, or a value that can't convert to the target type (e.g. text for a
   * number).
   */
  @ExceptionHandler(HttpMessageNotReadableException.class)
  public ResponseEntity<ErrorBody> handleMessageNotReadable(HttpMessageNotReadableException ex) {
    log.warn("Malformed request body: {}", ex.getMessage());
    return build(HttpStatus.BAD_REQUEST, "Malformed request body", null);
  }

  @ExceptionHandler(MissingServletRequestParameterException.class)
  public ResponseEntity<ErrorBody> handleMissingParameter(
      MissingServletRequestParameterException ex) {
    log.warn("Missing required parameter: {}", ex.getParameterName());
    return build(
        HttpStatus.BAD_REQUEST, "Missing required parameter: " + ex.getParameterName(), null);
  }

  /** A multipart request is missing a required part — e.g. no {@code file} on a file upload. */
  @ExceptionHandler(MissingServletRequestPartException.class)
  public ResponseEntity<ErrorBody> handleMissingPart(MissingServletRequestPartException ex) {
    log.warn("Missing required part: {}", ex.getRequestPartName());
    return build(HttpStatus.BAD_REQUEST, "Missing required part: " + ex.getRequestPartName(), null);
  }

  /**
   * A path variable or query param couldn't convert to its expected type (e.g. "abc" for an id).
   */
  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  public ResponseEntity<ErrorBody> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
    log.warn("Invalid value for parameter {}: {}", ex.getName(), ex.getValue());
    return build(HttpStatus.BAD_REQUEST, "Invalid value for parameter: " + ex.getName(), null);
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  public ResponseEntity<ErrorBody> handleMethodNotSupported(
      HttpRequestMethodNotSupportedException ex) {
    return build(HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed", null);
  }

  /** Unique-index violation from a race the app-level existence check didn't catch. */
  @ExceptionHandler(DuplicateKeyException.class)
  public ResponseEntity<ErrorBody> handleDuplicateKey(DuplicateKeyException ex) {
    log.warn("Duplicate key: {}", ex.getMessage());
    return build(HttpStatus.CONFLICT, "Already exists", null);
  }

  /**
   * Spring's PathPatternParser throws this (not a plain 404) for any URL that matches no controller
   * mapping — without this handler, every typo'd/unmapped path (or routine scanner traffic) fell
   * through to the generic 500 handler and got logged as an "unhandled exception".
   */
  @ExceptionHandler(NoResourceFoundException.class)
  public ResponseEntity<ErrorBody> handleNoResourceFound(NoResourceFoundException ex) {
    return build(HttpStatus.NOT_FOUND, "Not found", null);
  }

  @ExceptionHandler(Exception.class)
  public ResponseEntity<ErrorBody> handleUnexpected(Exception ex) {
    log.error("Unhandled exception", ex);
    return build(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong", null);
  }

  private ResponseEntity<ErrorBody> build(
      HttpStatus status, String message, Map<String, List<String>> fieldErrors) {
    return ResponseEntity.status(status)
        .body(
            new ErrorBody(
                Instant.now(), status.value(), status.getReasonPhrase(), message, fieldErrors));
  }
}
