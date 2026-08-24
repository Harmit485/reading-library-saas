package com.libraryapp.expenses.internal.web;

import com.libraryapp.expenses.internal.ExpenseCategory;
import com.libraryapp.expenses.internal.ExpenseCategoryService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/expense-categories")
public class CategoryController {

  private final ExpenseCategoryService service;

  public CategoryController(ExpenseCategoryService service) {
    this.service = service;
  }

  public record AddRequest(@NotBlank String name) {}

  @GetMapping
  public List<ExpenseCategory> list() {
    return service.list();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ExpenseCategory add(@Valid @RequestBody AddRequest r) {
    return service.add(r.name());
  }
}
