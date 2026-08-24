package com.libraryapp.platform.config;

import java.util.List;

/**
 * One configurable field. Known fields ship as defaults; tenants may toggle {@code required}/{@code
 * visible}, rename via {@code label}, add {@code helpText}, constrain with {@code
 * validationPattern}, or add entirely new fields ({@code custom = true}).
 *
 * @param key stable identifier (e.g. {@code "guardianMobile"})
 * @param label display name (tenant-overridable)
 * @param type input/validation type
 * @param required must be provided when visible
 * @param visible shown in forms and validated
 * @param helpText optional helper text
 * @param validationPattern optional regex the value must match
 * @param options allowed values for {@link FieldType#DROPDOWN}
 * @param custom true for tenant-defined fields (stored in customFields)
 */
public record FieldDefinition(
    String key,
    String label,
    FieldType type,
    boolean required,
    boolean visible,
    String helpText,
    String validationPattern,
    List<String> options,
    boolean custom) {
  /** Convenience for a known, visible field with no extra constraints. */
  public static FieldDefinition known(String key, String label, FieldType type, boolean required) {
    return new FieldDefinition(key, label, type, required, true, null, null, List.of(), false);
  }
}
