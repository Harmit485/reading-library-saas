package com.libraryapp.library.internal;

import com.libraryapp.platform.tenant.TenantContext;
import com.libraryapp.platform.tenant.TenantProvisionedEvent;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Seeds a workable default library setup when a tenant is created: three shifts, one room (with
 * generated seats), and a couple of plans. The owner can edit or delete any of it afterwards. Runs
 * synchronously in the provisioning thread; binds the new tenant to {@link TenantContext} for the
 * duration.
 */
@Component
public class LibraryDefaultsSeeder {

  private final RoomService roomService;
  private final ShiftService shiftService;
  private final PlanService planService;

  public LibraryDefaultsSeeder(
      RoomService roomService, ShiftService shiftService, PlanService planService) {
    this.roomService = roomService;
    this.shiftService = shiftService;
    this.planService = planService;
  }

  @EventListener
  public void onTenantProvisioned(TenantProvisionedEvent event) {
    String previous = TenantContext.get();
    try {
      TenantContext.set(event.tenantId());

      shiftService.create("Morning", hm(6, 0), hm(14, 0));
      Shift evening = shiftService.create("Evening", hm(14, 0), hm(22, 0)).shift();
      Shift fullDay = shiftService.create("Full Day", hm(6, 0), hm(22, 0)).shift();

      Room hall =
          roomService.create(
              new RoomService.CreateRoomCommand(
                  "Hall A",
                  GenderPolicy.ANY,
                  false,
                  AllocationMode.DEDICATED,
                  3,
                  4,
                  null,
                  List.of("Wi-Fi", "Drinking Water")));

      planService.create(
          plan("Monthly — Full Day", hall.getId(), fullDay.getId(), 30, "1200", "200", "500"));
      planService.create(
          plan("Monthly — Evening", hall.getId(), evening.getId(), 30, "800", "200", "0"));
    } finally {
      if (previous != null) {
        TenantContext.set(previous);
      } else {
        TenantContext.clear();
      }
    }
  }

  private int hm(int hours, int minutes) {
    return hours * 60 + minutes;
  }

  private Plan plan(
      String name,
      String roomId,
      String shiftId,
      int durationDays,
      String price,
      String joiningFee,
      String deposit) {
    Plan plan = new Plan();
    plan.setName(name);
    plan.setRoomId(roomId);
    plan.setShiftId(shiftId);
    plan.setAllocationMode(AllocationMode.DEDICATED);
    plan.setDurationDays(durationDays);
    plan.setPrice(new BigDecimal(price));
    plan.setJoiningFee(new BigDecimal(joiningFee));
    plan.setSecurityDeposit(new BigDecimal(deposit));
    return plan;
  }
}
