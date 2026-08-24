package library.management.service;

import library.management.model.Payment;
import library.management.model.PaymentMode;

import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Owns payments. Answers the money questions the owner cares about: how much was
 * collected in a period, and how much a subscription still owes (dues).
 */
final class BillingManager {

    private final List<Payment> payments = new CopyOnWriteArrayList<>();
    private final ConcurrentHashMap<String, Long> paidBySubscription = new ConcurrentHashMap<>();

    Payment record(String memberId, String subscriptionId, long amount, PaymentMode mode, LocalDate date) {
        Payment payment = Payment.of(memberId, subscriptionId, amount, mode, date);
        payments.add(payment);
        if (subscriptionId != null) {
            paidBySubscription.merge(subscriptionId, amount, Long::sum);
        }
        return payment;
    }

    long paidFor(String subscriptionId) {
        return paidBySubscription.getOrDefault(subscriptionId, 0L);
    }

    /** Total collected in the inclusive date range. */
    long revenue(LocalDate from, LocalDate to) {
        return payments.stream()
                .filter(p -> !p.date().isBefore(from) && !p.date().isAfter(to))
                .mapToLong(Payment::amount)
                .sum();
    }
}
