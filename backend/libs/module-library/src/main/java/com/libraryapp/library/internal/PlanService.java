package com.libraryapp.library.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;

/** Plans (priced offerings). CRUD for M1; subscription snapshotting is M3. */
@Service
public class PlanService {

  private final PlanRepository plans;

  public PlanService(PlanRepository plans) {
    this.plans = plans;
  }

  public Plan create(Plan plan) {
    requireValidFinancials(
        plan.getPrice(),
        plan.getJoiningFee(),
        plan.getSecurityDeposit(),
        plan.getLateFeePerDay(),
        plan.getDiscountPercent());
    return plans.save(plan);
  }

  public List<Plan> list() {
    return plans.findByTenantId(TenantContext.require());
  }

  /**
   * Partial update. Null fields are left unchanged; existing subscriptions are unaffected because
   * they snapshot plan values at allocation time.
   */
  public record PlanUpdate(
      String name,
      String roomId,
      String shiftId,
      AllocationMode allocationMode,
      Integer durationDays,
      BigDecimal price,
      BigDecimal joiningFee,
      BigDecimal securityDeposit,
      Boolean securityDepositRefundable,
      BigDecimal lateFeePerDay,
      BigDecimal discountPercent,
      Boolean active) {}

  public Plan update(String id, PlanUpdate u) {
    Plan plan = plans.findById(id).orElseThrow(() -> ApiException.notFound("Plan not found"));
    if (u.name() != null) {
      if (u.name().isBlank()) {
        throw ApiException.badRequest("Plan name cannot be blank");
      }
      plan.setName(u.name().trim());
    }
    if (u.roomId() != null) {
      plan.setRoomId(u.roomId());
    }
    if (u.shiftId() != null) {
      plan.setShiftId(u.shiftId());
    }
    if (u.allocationMode() != null) {
      plan.setAllocationMode(u.allocationMode());
    }
    if (u.durationDays() != null) {
      if (u.durationDays() <= 0) {
        throw ApiException.badRequest("Duration must be positive");
      }
      plan.setDurationDays(u.durationDays());
    }
    requireValidFinancials(
        u.price(), u.joiningFee(), u.securityDeposit(), u.lateFeePerDay(), u.discountPercent());
    if (u.price() != null) {
      plan.setPrice(u.price());
    }
    if (u.joiningFee() != null) {
      plan.setJoiningFee(u.joiningFee());
    }
    if (u.securityDeposit() != null) {
      plan.setSecurityDeposit(u.securityDeposit());
    }
    if (u.securityDepositRefundable() != null) {
      plan.setSecurityDepositRefundable(u.securityDepositRefundable());
    }
    if (u.lateFeePerDay() != null) {
      plan.setLateFeePerDay(u.lateFeePerDay());
    }
    if (u.discountPercent() != null) {
      plan.setDiscountPercent(u.discountPercent());
    }
    if (u.active() != null) {
      plan.setActive(u.active());
    }
    return plans.save(plan);
  }

  /**
   * Delete a plan. Existing subscriptions snapshot the plan (name/price/duration) at purchase time,
   * so removing the plan only takes it off the offerings list and never rewrites history.
   */
  public void delete(String id) {
    Plan plan = plans.findById(id).orElseThrow(() -> ApiException.notFound("Plan not found"));
    plans.delete(plan);
  }

  /** Null fields are skipped — callers pass only what they're setting (create supplies all). */
  private void requireValidFinancials(
      BigDecimal price,
      BigDecimal joiningFee,
      BigDecimal securityDeposit,
      BigDecimal lateFeePerDay,
      BigDecimal discountPercent) {
    requireNonNegative("price", price);
    requireNonNegative("joiningFee", joiningFee);
    requireNonNegative("securityDeposit", securityDeposit);
    requireNonNegative("lateFeePerDay", lateFeePerDay);
    if (discountPercent != null
        && (discountPercent.signum() < 0
            || discountPercent.compareTo(BigDecimal.valueOf(100)) > 0)) {
      throw ApiException.badRequest("discountPercent must be between 0 and 100");
    }
  }

  private void requireNonNegative(String field, BigDecimal value) {
    if (value != null && value.signum() < 0) {
      throw ApiException.badRequest(field + " cannot be negative");
    }
  }
}
