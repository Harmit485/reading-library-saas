package com.libraryapp.expenses.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.storage.FileStorage;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Expenses with an optional approval workflow (PENDING → APPROVED; only APPROVED counts in
 * reports), backdating within the tenant window, bill uploads, and category/month reports.
 */
@Service
public class ExpenseService {

  private final ExpenseRepository expenses;
  private final ExpenseCategoryRepository categories;
  private final FileStorage fileStorage;
  private final int maxBackdateDays;

  public ExpenseService(
      ExpenseRepository expenses,
      ExpenseCategoryRepository categories,
      FileStorage fileStorage,
      @Value("${app.expense.max-backdate-days:30}") int maxBackdateDays) {
    this.expenses = expenses;
    this.categories = categories;
    this.fileStorage = fileStorage;
    this.maxBackdateDays = maxBackdateDays;
  }

  public record RecordCommand(
      String category,
      BigDecimal amount,
      String vendorId,
      String recordedFor,
      String note,
      boolean requireApproval,
      String createdBy) {}

  public record CategoryTotal(String category, BigDecimal total) {}

  public record MonthTotal(String yearMonth, BigDecimal total) {}

  public Expense record(RecordCommand cmd) {
    if (cmd.amount() == null || cmd.amount().signum() <= 0) {
      throw ApiException.badRequest("Amount must be positive");
    }
    LocalDate today = LocalDate.now();
    LocalDate recordedFor = cmd.recordedFor() != null ? LocalDate.parse(cmd.recordedFor()) : today;
    if (recordedFor.isAfter(today)) {
      throw ApiException.badRequest("recordedFor cannot be in the future");
    }
    if (recordedFor.isBefore(today.minusDays(maxBackdateDays))) {
      throw ApiException.badRequest(
          "Backdating beyond " + maxBackdateDays + " days is not allowed");
    }
    requireValidCategory(cmd.category());

    Expense e = new Expense();
    e.setCategory(cmd.category());
    e.setAmount(cmd.amount());
    e.setVendorId(cmd.vendorId());
    e.setRecordedFor(recordedFor.toString());
    e.setYearMonth(recordedFor.toString().substring(0, 7));
    e.setNote(cmd.note());
    e.setCreatedBy(cmd.createdBy());
    e.setStatus(cmd.requireApproval() ? Expense.PENDING : Expense.APPROVED);
    return expenses.save(e);
  }

  public Expense update(
      String id,
      String category,
      BigDecimal amount,
      String vendorId,
      String note,
      LocalDate recordedFor) {
    Expense e = get(id);
    if (category != null) {
      requireValidCategory(category);
      e.setCategory(category);
    }
    if (amount != null) {
      if (amount.signum() <= 0) {
        throw ApiException.badRequest("Amount must be positive");
      }
      e.setAmount(amount);
    }
    if (vendorId != null) {
      e.setVendorId(vendorId);
    }
    if (note != null) {
      e.setNote(note);
    }
    if (recordedFor != null) {
      // Same window record() enforces — edits must not sneak dates past it.
      LocalDate today = LocalDate.now();
      if (recordedFor.isAfter(today)) {
        throw ApiException.badRequest("recordedFor cannot be in the future");
      }
      if (recordedFor.isBefore(today.minusDays(maxBackdateDays))) {
        throw ApiException.badRequest(
            "Backdating beyond " + maxBackdateDays + " days is not allowed");
      }
      e.setRecordedFor(recordedFor.toString());
      e.setYearMonth(recordedFor.toString().substring(0, 7));
    }
    return expenses.save(e);
  }

  public List<Expense> list(String status, String category, String from, String to) {
    String tenant = TenantContext.require();
    List<Expense> base =
        status != null
            ? expenses.findByTenantIdAndStatus(tenant, status)
            : expenses.findByTenantId(tenant);
    if (category == null && from == null && to == null) {
      return base;
    }
    return base.stream()
        .filter(e -> category == null || category.equals(e.getCategory()))
        .filter(e -> from == null || e.getRecordedFor().compareTo(from) >= 0)
        .filter(e -> to == null || e.getRecordedFor().compareTo(to) <= 0)
        .toList();
  }

  public Expense approve(String expenseId, String approvedBy) {
    Expense e = get(expenseId);
    if (!Expense.PENDING.equals(e.getStatus())) {
      throw ApiException.badRequest("Only a pending expense can be approved");
    }
    e.setStatus(Expense.APPROVED);
    e.setApprovedBy(approvedBy);
    return expenses.save(e);
  }

  public Expense uploadBill(String expenseId, byte[] content, String contentType) {
    Expense e = get(expenseId);
    String key = "tenants/" + TenantContext.require() + "/expenses/" + expenseId + "/bill";
    fileStorage.upload(key, content, contentType == null ? "image/jpeg" : contentType);
    e.setBillFileKey(key);
    return expenses.save(e);
  }

  public byte[] billBytes(String expenseId) {
    Expense e = get(expenseId);
    if (e.getBillFileKey() == null) {
      throw ApiException.notFound("No bill on file");
    }
    return fileStorage.download(e.getBillFileKey());
  }

  public List<CategoryTotal> reportByCategory(String from, String to) {
    Map<String, BigDecimal> totals = new TreeMap<>();
    for (Expense e : approvedExpenses(from, to)) {
      totals.merge(e.getCategory(), e.getAmount(), BigDecimal::add);
    }
    return totals.entrySet().stream()
        .map(x -> new CategoryTotal(x.getKey(), x.getValue()))
        .toList();
  }

  public List<MonthTotal> reportByMonth() {
    Map<String, BigDecimal> totals = new TreeMap<>();
    for (Expense e : approvedExpenses(null, null)) {
      totals.merge(e.getYearMonth(), e.getAmount(), BigDecimal::add);
    }
    return totals.entrySet().stream().map(x -> new MonthTotal(x.getKey(), x.getValue())).toList();
  }

  /** Both bounds present uses the indexed range query; otherwise filters in memory. */
  private List<Expense> approvedExpenses(String from, String to) {
    String tenant = TenantContext.require();
    if (from != null && to != null) {
      return expenses.findApprovedInRange(tenant, from, to);
    }
    return expenses.findByTenantIdAndStatus(tenant, Expense.APPROVED).stream()
        .filter(e -> from == null || e.getRecordedFor().compareTo(from) >= 0)
        .filter(e -> to == null || e.getRecordedFor().compareTo(to) <= 0)
        .toList();
  }

  private Expense get(String id) {
    return expenses.findById(id).orElseThrow(() -> ApiException.notFound("Expense not found"));
  }

  private void requireValidCategory(String category) {
    if (category != null
        && categories.findByTenantIdAndName(TenantContext.require(), category).isEmpty()) {
      throw ApiException.badRequest("Unknown expense category: " + category);
    }
  }
}
