package com.libraryapp.expenses.api;

import java.math.BigDecimal;
import java.util.Map;

/** PUBLIC read API of expenses — approved-expense aggregates for the dashboard. */
public interface ExpenseQuery {

  BigDecimal approved(String fromIso, String toIso);

  /** Approved expense per day (ISO date -> amount) over the range. */
  Map<String, BigDecimal> dailyApproved(String fromIso, String toIso);
}
