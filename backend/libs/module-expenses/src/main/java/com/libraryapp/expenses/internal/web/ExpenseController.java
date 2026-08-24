package com.libraryapp.expenses.internal.web;

import com.libraryapp.expenses.internal.Expense;
import com.libraryapp.expenses.internal.ExpenseService;
import com.libraryapp.expenses.internal.RecurringExpenseService;
import com.libraryapp.platform.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

  private final ExpenseService expenseService;
  private final RecurringExpenseService recurringService;

  public ExpenseController(
      ExpenseService expenseService, RecurringExpenseService recurringService) {
    this.expenseService = expenseService;
    this.recurringService = recurringService;
  }

  public record RecordRequest(
      @NotBlank String category,
      @NotNull BigDecimal amount,
      String vendorId,
      String recordedFor,
      String note,
      boolean requireApproval) {}

  public record UpdateRequest(
      String category, BigDecimal amount, String vendorId, String note, LocalDate recordedFor) {}

  public record RunResponse(int created) {}

  private static String uid(AuthenticatedUser u) {
    return u == null ? null : u.userId();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Expense record(
      @Valid @RequestBody RecordRequest r, @AuthenticationPrincipal AuthenticatedUser user) {
    return expenseService.record(
        new ExpenseService.RecordCommand(
            r.category(),
            r.amount(),
            r.vendorId(),
            r.recordedFor(),
            r.note(),
            r.requireApproval(),
            uid(user)));
  }

  @PatchMapping("/{id}")
  public Expense update(@PathVariable String id, @Valid @RequestBody UpdateRequest r) {
    return expenseService.update(
        id, r.category(), r.amount(), r.vendorId(), r.note(), r.recordedFor());
  }

  @GetMapping
  public List<Expense> list(
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String category,
      @RequestParam(required = false) String from,
      @RequestParam(required = false) String to) {
    return expenseService.list(status, category, from, to);
  }

  /** Owner-only: staff cannot approve their own (or anyone's) pending expense. */
  @PostMapping("/{id}/approve")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public Expense approve(@PathVariable String id, @AuthenticationPrincipal AuthenticatedUser user) {
    return expenseService.approve(id, uid(user));
  }

  @PostMapping("/{id}/bill")
  public Expense uploadBill(@PathVariable String id, @RequestParam("file") MultipartFile file)
      throws IOException {
    return expenseService.uploadBill(id, file.getBytes(), file.getContentType());
  }

  @GetMapping("/{id}/bill")
  public ResponseEntity<byte[]> bill(@PathVariable String id) {
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_OCTET_STREAM)
        .body(expenseService.billBytes(id));
  }

  @GetMapping("/reports/by-category")
  public List<ExpenseService.CategoryTotal> byCategory(
      @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
    return expenseService.reportByCategory(from, to);
  }

  @GetMapping("/reports/by-month")
  public List<ExpenseService.MonthTotal> byMonth() {
    return expenseService.reportByMonth();
  }

  @PostMapping("/recurring/run")
  public RunResponse runRecurring() {
    return new RunResponse(recurringService.runForCurrentTenant());
  }
}
