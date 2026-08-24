package com.libraryapp.library.internal;

/**
 * How seats in a room are given out. DEDICATED — one member owns the seat all day. FLOATING —
 * first-come capacity-based, no fixed seat. SHIFT_BASED_DEDICATED — a member owns the seat for a
 * specific shift.
 */
public enum AllocationMode {
  DEDICATED,
  FLOATING,
  SHIFT_BASED_DEDICATED
}
