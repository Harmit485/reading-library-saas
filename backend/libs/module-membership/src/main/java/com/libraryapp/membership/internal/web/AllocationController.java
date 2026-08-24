package com.libraryapp.membership.internal.web;

import com.libraryapp.membership.internal.AllocationService;
import com.libraryapp.membership.internal.Subscription;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/allocations")
public class AllocationController {

  private final AllocationService allocationService;

  public AllocationController(AllocationService allocationService) {
    this.allocationService = allocationService;
  }

  public record AllocateRequest(
      @NotBlank String memberId,
      @NotBlank String planId,
      @NotBlank String seatId,
      @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate) {}

  @GetMapping("/availability")
  public List<AllocationService.SeatAvailability> availability(
      @RequestParam String roomId, @RequestParam String shiftId) {
    return allocationService.availability(roomId, shiftId);
  }

  /** Per-seat occupancy (with occupant identity) for a room's seat map. */
  @GetMapping("/occupancy")
  public List<AllocationService.SeatOccupancy> occupancy(@RequestParam String roomId) {
    return allocationService.occupancy(roomId);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Subscription allocate(@Valid @RequestBody AllocateRequest r) {
    return allocationService.allocate(r.memberId(), r.planId(), r.seatId(), r.startDate());
  }
}
