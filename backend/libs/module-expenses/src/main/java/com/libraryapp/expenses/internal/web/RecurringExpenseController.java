package com.libraryapp.expenses.internal.web;

import com.libraryapp.expenses.internal.RecurringExpense;
import com.libraryapp.expenses.internal.RecurringExpenseService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/recurring-expenses")
public class RecurringExpenseController {

  private final RecurringExpenseService service;

  public RecurringExpenseController(RecurringExpenseService service) {
    this.service = service;
  }

  public record AddRequest(
      @NotBlank String category,
      @NotNull BigDecimal amount,
      String vendorId,
      @Min(1) @Max(31) int dayOfMonth,
      String note) {}

  @GetMapping
  public List<RecurringExpense> list() {
    return service.list();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public RecurringExpense add(@Valid @RequestBody AddRequest r) {
    return service.add(r.category(), r.amount(), r.vendorId(), r.dayOfMonth(), r.note());
  }
}
