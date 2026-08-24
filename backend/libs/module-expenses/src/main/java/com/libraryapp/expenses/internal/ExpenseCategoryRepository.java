package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import java.util.Optional;

public interface ExpenseCategoryRepository extends TenantAwareRepository<ExpenseCategory> {
  List<ExpenseCategory> findByTenantId(String tenantId);

  Optional<ExpenseCategory> findByTenantIdAndName(String tenantId, String name);
}
