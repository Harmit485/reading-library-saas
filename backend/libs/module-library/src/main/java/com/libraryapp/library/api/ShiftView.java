package com.libraryapp.library.api;

public record ShiftView(String id, String name, int startMinute, int endMinute) {
  /** Time bands overlap (touching edges do not count). */
  public boolean overlaps(ShiftView other) {
    return startMinute < other.endMinute && other.startMinute < endMinute;
  }
}
