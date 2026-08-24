package com.libraryapp.expenses.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

@Service
public class ExpenseCategoryService {

  private final ExpenseCategoryRepository categories;

  public ExpenseCategoryService(ExpenseCategoryRepository categories) {
    this.categories = categories;
  }

  public List<ExpenseCategory> list() {
    return categories.findByTenantId(TenantContext.require());
  }

  public ExpenseCategory add(String name) {
    if (categories.findByTenantIdAndName(TenantContext.require(), name).isPresent()) {
      throw ApiException.conflict("Category already exists: " + name);
    }
    try {
      return categories.save(new ExpenseCategory(name));
    } catch (DuplicateKeyException race) {
      // Two concurrent adds for the same name — the unique index caught what the check above
      // couldn't (TOCTOU); report it as the same conflict rather than a generic 500.
      throw ApiException.conflict("Category already exists: " + name);
    }
  }
}
