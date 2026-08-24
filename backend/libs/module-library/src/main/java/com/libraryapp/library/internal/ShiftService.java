package com.libraryapp.library.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Shifts. Creating a shift does not block on overlap (a full-day shift is expected to overlap
 * sub-shifts) but reports which existing shifts it overlaps so the UI can warn the owner.
 */
@Service
public class ShiftService {

  private final ShiftRepository shifts;
  private final PlanRepository plans;

  public ShiftService(ShiftRepository shifts, PlanRepository plans) {
    this.shifts = shifts;
    this.plans = plans;
  }

  public record CreateShiftResult(Shift shift, List<String> overlapsWith) {}

  public CreateShiftResult create(String name, int startMinute, int endMinute) {
    if (startMinute < 0 || endMinute > 24 * 60 || startMinute >= endMinute) {
      throw ApiException.badRequest("invalid shift times");
    }
    Shift shift = new Shift(name, startMinute, endMinute);
    List<String> overlaps = list().stream().filter(shift::overlaps).map(Shift::getName).toList();
    Shift saved = shifts.save(shift);
    return new CreateShiftResult(saved, overlaps);
  }

  public List<Shift> list() {
    return shifts.findByTenantIdOrderByStartMinuteAsc(TenantContext.require());
  }

  /** Partial update of a shift's name/times. Null fields are left unchanged. */
  public Shift update(String id, String name, Integer startMinute, Integer endMinute) {
    Shift shift = shifts.findById(id).orElseThrow(() -> ApiException.notFound("Shift not found"));
    int start = startMinute != null ? startMinute : shift.getStartMinute();
    int end = endMinute != null ? endMinute : shift.getEndMinute();
    if (start < 0 || end > 24 * 60 || start >= end) {
      throw ApiException.badRequest("invalid shift times");
    }
    if (name != null) {
      if (name.isBlank()) {
        throw ApiException.badRequest("Shift name cannot be blank");
      }
      shift.setName(name.trim());
    }
    shift.setStartMinute(start);
    shift.setEndMinute(end);
    return shifts.save(shift);
  }

  /**
   * Delete a shift. Blocked while any plan still references it, so plans never point at a shift
   * that no longer exists (existing subscriptions snapshot their own timing and are unaffected).
   */
  public void delete(String id) {
    String tenant = TenantContext.require();
    Shift shift = shifts.findById(id).orElseThrow(() -> ApiException.notFound("Shift not found"));
    long inUse =
        plans.findByTenantId(tenant).stream().filter(p -> id.equals(p.getShiftId())).count();
    if (inUse > 0) {
      throw ApiException.conflict(
          "This shift is used by " + inUse + " plan(s) — delete or reassign those plans first.");
    }
    shifts.delete(shift);
  }
}
