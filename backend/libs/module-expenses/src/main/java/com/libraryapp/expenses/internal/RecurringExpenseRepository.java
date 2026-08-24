package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;

public interface RecurringExpenseRepository extends TenantAwareRepository<RecurringExpense> {
  List<RecurringExpense> findByTenantId(String tenantId);
}
