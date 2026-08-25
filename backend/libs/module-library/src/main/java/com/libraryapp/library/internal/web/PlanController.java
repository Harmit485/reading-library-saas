package com.libraryapp.library.internal.web;

import com.libraryapp.library.internal.AllocationMode;
import com.libraryapp.library.internal.Plan;
import com.libraryapp.library.internal.PlanService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/plans")
public class PlanController {

  private final PlanService planService;

  public PlanController(PlanService planService) {
    this.planService = planService;
  }

  public record CreatePlanRequest(
      @NotBlank String name,
      String roomId,
      String shiftId,
      AllocationMode allocationMode,
      @Positive int durationDays,
      @PositiveOrZero BigDecimal price,
      @PositiveOrZero BigDecimal joiningFee,
      @PositiveOrZero BigDecimal securityDeposit,
      Boolean securityDepositRefundable,
      @PositiveOrZero BigDecimal lateFeePerDay,
      @DecimalMin("0.0") @DecimalMax("100.0") BigDecimal discountPercent) {}

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Plan create(@Valid @RequestBody CreatePlanRequest r) {
    Plan plan = new Plan();
    plan.setName(r.name());
    plan.setRoomId(r.roomId());
    plan.setShiftId(r.shiftId());
    plan.setAllocationMode(
        r.allocationMode() == null ? AllocationMode.DEDICATED : r.allocationMode());
    plan.setDurationDays(r.durationDays());
    plan.setPrice(orZero(r.price()));
    plan.setJoiningFee(orZero(r.joiningFee()));
    plan.setSecurityDeposit(orZero(r.securityDeposit()));
    plan.setSecurityDepositRefundable(
        r.securityDepositRefundable() == null || r.securityDepositRefundable());
    plan.setLateFeePerDay(orZero(r.lateFeePerDay()));
    plan.setDiscountPercent(orZero(r.discountPercent()));
    return planService.create(plan);
  }

  @GetMapping
  public List<Plan> list() {
    return planService.list();
  }

  public record UpdatePlanRequest(
      String name,
      String roomId,
      String shiftId,
      AllocationMode allocationMode,
      Integer durationDays,
      @PositiveOrZero BigDecimal price,
      @PositiveOrZero BigDecimal joiningFee,
      @PositiveOrZero BigDecimal securityDeposit,
      Boolean securityDepositRefundable,
      @PositiveOrZero BigDecimal lateFeePerDay,
      @DecimalMin("0.0") @DecimalMax("100.0") BigDecimal discountPercent,
      Boolean active) {}

  @PatchMapping("/{id}")
  public Plan update(@PathVariable String id, @Valid @RequestBody UpdatePlanRequest r) {
    return planService.update(
        id,
        new PlanService.PlanUpdate(
            r.name(),
            r.roomId(),
            r.shiftId(),
            r.allocationMode(),
            r.durationDays(),
            r.price(),
            r.joiningFee(),
            r.securityDeposit(),
            r.securityDepositRefundable(),
            r.lateFeePerDay(),
            r.discountPercent(),
            r.active()));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable String id) {
    planService.delete(id);
  }

  private BigDecimal orZero(BigDecimal value) {
    return value == null ? BigDecimal.ZERO : value;
  }
}
