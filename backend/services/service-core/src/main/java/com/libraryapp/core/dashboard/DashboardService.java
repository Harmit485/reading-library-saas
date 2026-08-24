package com.libraryapp.core.dashboard;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.libraryapp.billing.api.BillingQuery;
import com.libraryapp.expenses.api.ExpenseQuery;
import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.ShiftView;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.membership.api.MembershipStats;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Assembles the owner dashboard from each module's read API — the transactional modules own their
 * aggregates; this only composes them.
 *
 * <p>The financial figures and the cash-flow chart are computed for a selectable period (defaults
 * to the current month); occupancy, membership and outstanding dues are always the current
 * snapshot.
 *
 * <p>Only the <em>default</em> (current-month) view is cached in Redis, keyed by tenant, and that
 * cache is evicted the moment any domain event is published for the tenant (see {@code
 * KafkaDomainEventPublisher}) — so a payment/expense/ allocation shows up immediately rather than
 * after the TTL. The short TTL is a safety net for the rare write that doesn't publish an event
 * (e.g. a seat status change). Explicit date-range requests are computed fresh (the aggregation is
 * a few ms) and never cached.
 */
@Service
public class DashboardService {

  private static final Logger log = LoggerFactory.getLogger(DashboardService.class);
  private static final Duration TTL = Duration.ofSeconds(20);

  /** Above this span the cash-flow chart is bucketed by month instead of by day. */
  private static final long DAILY_MAX_SPAN_DAYS = 92;

  private final BillingQuery billing;
  private final ExpenseQuery expenses;
  private final MembershipQuery membership;
  private final LibraryQuery library;
  private final DashboardCache cache;
  private final ObjectMapper objectMapper;

  public DashboardService(
      BillingQuery billing,
      ExpenseQuery expenses,
      MembershipQuery membership,
      LibraryQuery library,
      DashboardCache cache,
      ObjectMapper objectMapper) {
    this.billing = billing;
    this.expenses = expenses;
    this.membership = membership;
    this.library = library;
    this.cache = cache;
    this.objectMapper = objectMapper;
  }

  /** Financial totals for the selected period. */
  public record Period(
      String from,
      String to,
      BigDecimal revenue,
      BigDecimal expenses,
      BigDecimal net,
      Map<String, BigDecimal> paymentModeSplit) {}

  public record ShiftOccupancy(
      String shiftId, String shiftName, long allocated, long capacity, int percent) {}

  public record Occupancy(
      long activeSeats,
      long activeAllocations,
      int overallPercent,
      List<ShiftOccupancy> perShift) {}

  public record CashflowPoint(String date, BigDecimal revenue, BigDecimal expense) {}

  public record Dashboard(
      Period period,
      BigDecimal totalOutstanding,
      MembershipStats membership,
      Occupancy occupancy,
      List<CashflowPoint> cashflow) {}

  /**
   * @param from inclusive start (null = first day of the current month)
   * @param to inclusive end (null = today)
   */
  public Dashboard get(LocalDate from, LocalDate to) {
    LocalDate today = LocalDate.now();

    if (from == null && to == null) {
      // Default view (current month) — the polled one, so it's cached.
      String tenant = TenantContext.require();
      String cached = null;
      try {
        cached = cache.read(tenant);
      } catch (Exception e) {
        // A Redis outage must degrade to a fresh compute, not 500 the whole dashboard.
        log.warn("Could not read dashboard cache: {}", e.getMessage());
      }
      if (cached != null) {
        try {
          return objectMapper.readValue(cached, Dashboard.class);
        } catch (Exception ignore) {
          // fall through and recompute on any deserialization drift
        }
      }
      Dashboard dashboard = compute(today.withDayOfMonth(1), today);
      try {
        cache.write(tenant, objectMapper.writeValueAsString(dashboard), TTL);
      } catch (Exception e) {
        log.warn("Could not cache dashboard: {}", e.getMessage());
      }
      return dashboard;
    }

    LocalDate f = from != null ? from : today.withDayOfMonth(1);
    LocalDate t = to != null ? to : today;
    if (f.isAfter(t)) {
      throw ApiException.badRequest("'from' must be on or before 'to'");
    }
    return compute(f, t);
  }

  private Dashboard compute(LocalDate from, LocalDate to) {
    String fromIso = from.toString();
    String toIso = to.toString();

    BigDecimal revenue = billing.revenue(fromIso, toIso);
    BigDecimal expense = expenses.approved(fromIso, toIso);
    Period period =
        new Period(
            fromIso,
            toIso,
            revenue,
            expense,
            revenue.subtract(expense),
            billing.paymentModeSplit(fromIso, toIso));

    return new Dashboard(
        period,
        billing.totalOutstanding(),
        membership.membershipStats(),
        occupancy(),
        cashflow(from, to));
  }

  private Occupancy occupancy() {
    long activeSeats = library.activeSeatCount();
    List<ShiftView> shifts = library.shifts();
    Map<String, Long> byShift = membership.activeAllocationsByShift();

    List<ShiftOccupancy> perShift = new ArrayList<>();
    long totalAllocated = 0;
    for (ShiftView s : shifts) {
      long allocated = byShift.getOrDefault(s.id(), 0L);
      totalAllocated += allocated;
      int percent = activeSeats > 0 ? (int) Math.round(allocated * 100.0 / activeSeats) : 0;
      perShift.add(new ShiftOccupancy(s.id(), s.name(), allocated, activeSeats, percent));
    }
    // "How full is the hall?" — the seat, not the seat-shift slot, is the unit an
    // owner thinks in. Dividing by seats x shifts badly understates occupancy,
    // because one Full Day booking already blocks that seat's morning AND evening.
    long occupiedSeats = membership.occupiedSeatCount();
    int overall = activeSeats > 0 ? (int) Math.round(occupiedSeats * 100.0 / activeSeats) : 0;
    return new Occupancy(activeSeats, totalAllocated, overall, perShift);
  }

  /**
   * Cash-flow series for the period: daily points for short ranges, monthly buckets for long ones.
   */
  private List<CashflowPoint> cashflow(LocalDate from, LocalDate to) {
    Map<String, BigDecimal> dailyRevenue = billing.dailyRevenue(from.toString(), to.toString());
    Map<String, BigDecimal> dailyExpense = expenses.dailyApproved(from.toString(), to.toString());
    List<CashflowPoint> points = new ArrayList<>();

    if (ChronoUnit.DAYS.between(from, to) <= DAILY_MAX_SPAN_DAYS) {
      for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
        String iso = d.toString();
        points.add(
            new CashflowPoint(
                iso,
                dailyRevenue.getOrDefault(iso, BigDecimal.ZERO),
                dailyExpense.getOrDefault(iso, BigDecimal.ZERO)));
      }
      return points;
    }

    // Monthly buckets (label = YYYY-MM), pre-seeded so gaps render as zeros.
    Map<String, BigDecimal[]> byMonth = new LinkedHashMap<>();
    for (LocalDate m = from.withDayOfMonth(1); !m.isAfter(to); m = m.plusMonths(1)) {
      byMonth.put(
          m.toString().substring(0, 7), new BigDecimal[] {BigDecimal.ZERO, BigDecimal.ZERO});
    }
    dailyRevenue.forEach(
        (iso, v) -> {
          BigDecimal[] b = byMonth.get(iso.substring(0, 7));
          if (b != null) b[0] = b[0].add(v);
        });
    dailyExpense.forEach(
        (iso, v) -> {
          BigDecimal[] b = byMonth.get(iso.substring(0, 7));
          if (b != null) b[1] = b[1].add(v);
        });
    byMonth.forEach((month, b) -> points.add(new CashflowPoint(month, b[0], b[1])));
    return points;
  }
}
