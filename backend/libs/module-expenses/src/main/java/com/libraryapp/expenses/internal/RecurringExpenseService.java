package com.libraryapp.expenses.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Recurring (monthly) expenses. A scheduled sweep materialises due ones as PENDING draft expenses
 * for the owner to confirm. Cross-tenant: the sweep finds distinct tenants and processes each under
 * its own {@link TenantContext}.
 */
@Service
public class RecurringExpenseService {

  private static final Logger log = LoggerFactory.getLogger(RecurringExpenseService.class);

  private final RecurringExpenseRepository recurring;
  private final ExpenseRepository expenses;
  private final ExpenseCategoryRepository categories;
  private final MongoTemplate mongoTemplate;

  public RecurringExpenseService(
      RecurringExpenseRepository recurring,
      ExpenseRepository expenses,
      ExpenseCategoryRepository categories,
      MongoTemplate mongoTemplate) {
    this.recurring = recurring;
    this.expenses = expenses;
    this.categories = categories;
    this.mongoTemplate = mongoTemplate;
  }

  public List<RecurringExpense> list() {
    return recurring.findByTenantId(TenantContext.require());
  }

  public RecurringExpense add(
      String category, BigDecimal amount, String vendorId, int dayOfMonth, String note) {
    if (categories.findByTenantIdAndName(TenantContext.require(), category).isEmpty()) {
      throw ApiException.badRequest("Unknown expense category: " + category);
    }
    RecurringExpense r = new RecurringExpense();
    r.setCategory(category);
    r.setAmount(amount);
    r.setVendorId(vendorId);
    r.setDayOfMonth(dayOfMonth);
    r.setNote(note);
    r.setNextRunDate(nextRun(dayOfMonth, LocalDate.now()).toString());
    return recurring.save(r);
  }

  /** Materialise all due recurring entries for the current tenant. Returns count. */
  public int runForCurrentTenant() {
    LocalDate today = LocalDate.now();
    int created = 0;
    for (RecurringExpense r : recurring.findByTenantId(TenantContext.require())) {
      if (!r.isActive()
          || r.getNextRunDate() == null
          || LocalDate.parse(r.getNextRunDate()).isAfter(today)) {
        continue;
      }
      Expense e = new Expense();
      e.setCategory(r.getCategory());
      e.setAmount(r.getAmount());
      e.setVendorId(r.getVendorId());
      e.setRecordedFor(today.toString());
      e.setYearMonth(today.toString().substring(0, 7));
      e.setNote(r.getNote() == null ? "Recurring" : r.getNote() + " (recurring)");
      e.setStatus(Expense.PENDING); // owner confirms
      expenses.save(e);

      r.setNextRunDate(nextRun(r.getDayOfMonth(), today.plusDays(1)).toString());
      recurring.save(r);
      created++;
    }
    return created;
  }

  @Scheduled(cron = "${app.expense.recurring-cron:0 30 0 * * *}") // 00:30 daily
  public void sweepAllTenants() {
    List<String> tenants =
        mongoTemplate.findDistinct("tenantId", RecurringExpense.class, String.class);
    int total = 0;
    for (String tenant : tenants) {
      try {
        TenantContext.set(tenant);
        total += runForCurrentTenant();
      } catch (Exception e) {
        log.error("Recurring-expense sweep failed for tenant {}", tenant, e);
      } finally {
        TenantContext.clear();
      }
    }
    if (total > 0) {
      log.info("Recurring-expense sweep created {} draft expense(s)", total);
    }
  }

  /** The next occurrence of {@code dayOfMonth} on/after {@code from} (clamped to month length). */
  private LocalDate nextRun(int dayOfMonth, LocalDate from) {
    YearMonth ym = YearMonth.from(from);
    int day = Math.min(dayOfMonth, ym.lengthOfMonth());
    LocalDate candidate = ym.atDay(day);
    if (candidate.isBefore(from)) {
      YearMonth next = ym.plusMonths(1);
      candidate = next.atDay(Math.min(dayOfMonth, next.lengthOfMonth()));
    }
    return candidate;
  }
}
