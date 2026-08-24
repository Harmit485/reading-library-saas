package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A time band (e.g. Morning 06:00–14:00). Stored as minutes-from-midnight so overlap maths is
 * trivial and timezone-free.
 */
@Document("shifts")
public class Shift extends TenantAwareDocument {

  private String name;
  private int startMinute;
  private int endMinute;

  public Shift() {}

  public Shift(String name, int startMinute, int endMinute) {
    this.name = name;
    this.startMinute = startMinute;
    this.endMinute = endMinute;
  }

  /** True if this shift's time band overlaps {@code other}'s (touching edges do not count). */
  public boolean overlaps(Shift other) {
    return this.startMinute < other.endMinute && other.startMinute < this.endMinute;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public int getStartMinute() {
    return startMinute;
  }

  public void setStartMinute(int startMinute) {
    this.startMinute = startMinute;
  }

  public int getEndMinute() {
    return endMinute;
  }

  public void setEndMinute(int endMinute) {
    this.endMinute = endMinute;
  }
}
