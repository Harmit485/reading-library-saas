package com.libraryapp.expenses.internal;

import com.libraryapp.expenses.api.ExpenseQuery;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;

@Service
public class ExpenseQueryImpl implements ExpenseQuery {

  private final ExpenseRepository expenses;

  public ExpenseQueryImpl(ExpenseRepository expenses) {
    this.expenses = expenses;
  }

  @Override
  public BigDecimal approved(String fromIso, String toIso) {
    return inRange(fromIso, toIso).stream()
        .map(Expense::getAmount)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  @Override
  public Map<String, BigDecimal> dailyApproved(String fromIso, String toIso) {
    Map<String, BigDecimal> perDay = new TreeMap<>();
    for (Expense e : inRange(fromIso, toIso)) {
      perDay.merge(e.getRecordedFor(), e.getAmount(), BigDecimal::add);
    }
    return perDay;
  }

  private List<Expense> inRange(String fromIso, String toIso) {
    return expenses.findApprovedInRange(TenantContext.require(), fromIso, toIso);
  }
}
