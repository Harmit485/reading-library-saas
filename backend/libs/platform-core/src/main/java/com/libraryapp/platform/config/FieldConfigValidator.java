package com.libraryapp.platform.config;

import com.libraryapp.platform.common.ValidationException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * Validates a submitted payload against the tenant's field configuration — required/visible, regex
 * pattern, dropdown options, numeric type. This is why configurable fields are NOT annotated with
 * {@code @NotNull}: the rules live in config, not code, and vary per tenant.
 */
@Service
public class FieldConfigValidator {

  private final FieldConfigService configService;

  public FieldConfigValidator(FieldConfigService configService) {
    this.configService = configService;
  }

  /** Throws {@link ValidationException} with per-field messages if anything fails. */
  public void validate(String entity, Map<String, Object> payload) {
    Map<String, List<String>> errors = new LinkedHashMap<>();

    for (FieldDefinition field : configService.resolve(entity)) {
      if (!field.visible()) {
        continue;
      }
      Object value = payload.get(field.key());
      boolean empty = value == null || (value instanceof String s && s.isBlank());

      if (field.required() && empty) {
        addError(errors, field.key(), field.label() + " is required");
        continue;
      }
      if (empty) {
        continue;
      }
      validateValue(errors, field, value);
    }

    if (!errors.isEmpty()) {
      throw new ValidationException(errors);
    }
  }

  private void validateValue(
      Map<String, List<String>> errors, FieldDefinition field, Object value) {
    String asText = value.toString();

    if (field.validationPattern() != null && !asText.matches(field.validationPattern())) {
      addError(errors, field.key(), field.label() + " has an invalid format");
    }
    if (field.type() == FieldType.DROPDOWN
        && !field.options().isEmpty()
        && !field.options().contains(asText)) {
      addError(errors, field.key(), field.label() + " must be one of " + field.options());
    }
    if (field.type() == FieldType.NUMBER && !(value instanceof Number) && !isNumeric(asText)) {
      addError(errors, field.key(), field.label() + " must be a number");
    }
  }

  private boolean isNumeric(String text) {
    try {
      Double.parseDouble(text);
      return true;
    } catch (NumberFormatException e) {
      return false;
    }
  }

  private void addError(Map<String, List<String>> errors, String key, String message) {
    errors.computeIfAbsent(key, k -> new ArrayList<>()).add(message);
  }
}
