package library.management.model;

import java.time.LocalDate;
import java.util.UUID;

/**
 * A payment collected from a member, optionally against a subscription (so dues
 * can be computed per subscription). Immutable — a receipt, once written, stands.
 */
public record Payment(String id, String memberId, String subscriptionId,
                      long amount, PaymentMode mode, LocalDate date) {

    public static Payment of(String memberId, String subscriptionId, long amount, PaymentMode mode, LocalDate date) {
        return new Payment(UUID.randomUUID().toString(), memberId, subscriptionId, amount, mode, date);
    }
}
