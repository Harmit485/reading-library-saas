package com.libraryapp.library.api;

public record RoomView(String id, String name, String genderPolicy, String allocationMode) {

  public static final String GENDER_POLICY_LADIES = "LADIES";
  public static final String GENDER_POLICY_GENTS = "GENTS";
  public static final String GENDER_POLICY_ANY = "ANY";

  public static final String ALLOCATION_MODE_DEDICATED = "DEDICATED";
  public static final String ALLOCATION_MODE_FLOATING = "FLOATING";
  public static final String ALLOCATION_MODE_SHIFT_BASED_DEDICATED = "SHIFT_BASED_DEDICATED";
}
