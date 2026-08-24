package library.management.model;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Subscription lifecycle states + the legal-transition table (State pattern as
 * data). The table is the single source of truth for what's allowed.
 */
public enum SubscriptionStatus {
    ACTIVE, PAUSED, CANCELLED, EXPIRED;

    private static final Map<SubscriptionStatus, Set<SubscriptionStatus>> ALLOWED = Map.of(
            ACTIVE,    EnumSet.of(PAUSED, CANCELLED, EXPIRED),
            PAUSED,    EnumSet.of(ACTIVE, CANCELLED, EXPIRED),
            CANCELLED, EnumSet.noneOf(SubscriptionStatus.class),
            EXPIRED,   EnumSet.noneOf(SubscriptionStatus.class));

    public boolean canTransitionTo(SubscriptionStatus next) {
        return ALLOWED.get(this).contains(next);
    }
}
