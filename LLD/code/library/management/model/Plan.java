package library.management.model;

/** A purchasable plan: allocation mode + price + duration. */
public record Plan(String id, String name, AllocationMode mode, long price, int durationDays) {}
