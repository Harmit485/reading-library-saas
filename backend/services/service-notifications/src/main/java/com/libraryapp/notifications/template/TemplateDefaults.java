package com.libraryapp.notifications.template;

import com.libraryapp.events.payload.MemberRegistered;
import com.libraryapp.events.payload.PaymentRecorded;
import com.libraryapp.events.payload.SubscriptionExpiring;
import java.util.LinkedHashMap;
import java.util.Map;

/** Built-in default templates. Tenants override via the admin API. */
public final class TemplateDefaults {

  public record Template(String title, String body) {}

  public static final Map<String, Template> DEFAULTS = new LinkedHashMap<>();

  static {
    // Keyed by the event payloads' own TYPE constants (not literals) so a rename in
    // events-contract fails this module's compile instead of silently falling through
    // to the generic {{name}} template for every tenant.
    DEFAULTS.put(
        MemberRegistered.TYPE,
        new Template(
            "Welcome!",
            "Hi {{name}}, welcome to the library! Your membership ID is {{membershipId}}."));
    DEFAULTS.put(
        PaymentRecorded.TYPE,
        new Template(
            "Payment received",
            "Hi {{name}}, we received INR {{amount}} via {{mode}}. Receipt #{{receipt}}. Thank you!"));
    DEFAULTS.put(
        SubscriptionExpiring.TYPE,
        new Template(
            "Subscription expiring",
            "Hi {{name}}, your {{plan}} plan expires on {{endDate}} ({{daysLeft}} days left). Please renew to keep your seat."));
  }

  private TemplateDefaults() {}
}
