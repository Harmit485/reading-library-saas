package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantContext;
import com.libraryapp.platform.tenant.TenantProvisionedEvent;
import java.util.List;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Seeds default expense categories when a tenant is created. */
@Component
public class ExpenseDefaultsSeeder {

  private static final List<String> DEFAULTS =
      List.of(
          "Rent",
          "Electricity",
          "Water",
          "Internet",
          "Salary",
          "Housekeeping",
          "Repairs",
          "Furniture",
          "Stationery",
          "Marketing",
          "Utilities",
          "GST",
          "Misc");

  private final ExpenseCategoryRepository categories;

  public ExpenseDefaultsSeeder(ExpenseCategoryRepository categories) {
    this.categories = categories;
  }

  @EventListener
  public void on(TenantProvisionedEvent event) {
    String previous = TenantContext.get();
    try {
      TenantContext.set(event.tenantId());
      for (String name : DEFAULTS) {
        if (categories.findByTenantIdAndName(event.tenantId(), name).isEmpty()) {
          categories.save(new ExpenseCategory(name));
        }
      }
    } finally {
      if (previous != null) TenantContext.set(previous);
      else TenantContext.clear();
    }
  }
}
