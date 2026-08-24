package library.management.service;

import library.management.model.Expense;
import library.management.model.ExpenseCategory;

import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/** Owns the owner's expenses — the debit side of the monthly P&amp;L. */
final class ExpenseManager {

    private final List<Expense> expenses = new CopyOnWriteArrayList<>();

    Expense record(ExpenseCategory category, long amount, String note, LocalDate date) {
        Expense e = Expense.of(category, amount, date, note);
        expenses.add(e);
        return e;
    }

    long total(LocalDate from, LocalDate to) {
        return expenses.stream()
                .filter(e -> !e.date().isBefore(from) && !e.date().isAfter(to))
                .mapToLong(Expense::amount)
                .sum();
    }
}
