package library.management.model;

import java.time.LocalDate;
import java.util.UUID;

/** Money the owner spends running the library — the debit side of the P&amp;L. */
public record Expense(String id, ExpenseCategory category, long amount, LocalDate date, String note) {

    public static Expense of(ExpenseCategory category, long amount, LocalDate date, String note) {
        return new Expense(UUID.randomUUID().toString(), category, amount, date, note);
    }
}
