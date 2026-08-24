package library.management.model;

/** The person who runs the library — the actor behind every management action. */
public record Owner(String id, String name, String mobile) {}
