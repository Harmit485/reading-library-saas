package com.libraryapp.platform.config;

/**
 * Types a configurable field can take. Custom (tenant-defined) fields pick one of these; the
 * frontend renders the matching input and the validator applies the matching checks.
 */
public enum FieldType {
  TEXT,
  NUMBER,
  DATE,
  DROPDOWN,
  BOOLEAN,
  FILE_UPLOAD
}
