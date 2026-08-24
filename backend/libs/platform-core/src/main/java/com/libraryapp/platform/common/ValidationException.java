package com.libraryapp.platform.common;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * Raised by the config-driven {@link com.libraryapp.platform.config.FieldConfigValidator} when a
 * payload fails tenant field rules. Carries per-field messages so the frontend can highlight the
 * offending inputs.
 */
public class ValidationException extends ApiException {

  private final Map<String, List<String>> fieldErrors;

  public ValidationException(Map<String, List<String>> fieldErrors) {
    super(HttpStatus.UNPROCESSABLE_ENTITY, "Validation failed");
    this.fieldErrors = fieldErrors;
  }

  public Map<String, List<String>> fieldErrors() {
    return fieldErrors;
  }
}
