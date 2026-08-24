package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import org.springframework.data.mongodb.repository.Query;

public interface ExpenseRepository extends TenantAwareRepository<Expense> {
  List<Expense> findByTenantId(String tenantId);

  List<Expense> findByTenantIdAndStatus(String tenantId, String status);

  @Query("{ 'tenantId': ?0, 'status': 'APPROVED', 'recordedFor': { $gte: ?1, $lte: ?2 } }")
  List<Expense> findApprovedInRange(String tenantId, String from, String to);
}
