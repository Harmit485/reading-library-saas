package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** A tenant-editable expense category (seeded with sensible defaults). */
@Document("expense_categories")
@CompoundIndex(name = "tenant_category_uq", def = "{'tenantId': 1, 'name': 1}", unique = true)
public class ExpenseCategory extends TenantAwareDocument {
  private String name;

  public ExpenseCategory() {}

  public ExpenseCategory(String name) {
    this.name = name;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }
}
