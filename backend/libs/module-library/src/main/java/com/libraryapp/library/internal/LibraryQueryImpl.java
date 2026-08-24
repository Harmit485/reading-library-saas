package com.libraryapp.library.internal;

import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.PlanView;
import com.libraryapp.library.api.RoomView;
import com.libraryapp.library.api.SeatView;
import com.libraryapp.library.api.ShiftView;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

/**
 * Implements the library public API by reading the internal repositories and mapping to view
 * records — so other modules never touch library entities.
 */
@Service
public class LibraryQueryImpl implements LibraryQuery {

  private final SeatRepository seats;
  private final ShiftRepository shifts;
  private final RoomRepository rooms;
  private final PlanRepository plans;

  public LibraryQueryImpl(
      SeatRepository seats, ShiftRepository shifts, RoomRepository rooms, PlanRepository plans) {
    this.seats = seats;
    this.shifts = shifts;
    this.rooms = rooms;
    this.plans = plans;
  }

  @Override
  public Optional<SeatView> seat(String seatId) {
    return seats
        .findById(seatId)
        .map(
            s ->
                new SeatView(
                    s.getId(),
                    s.getRoomId(),
                    s.getRow(),
                    s.getCol(),
                    s.getSeatNumber(),
                    s.getStatus().name()));
  }

  @Override
  public Optional<ShiftView> shift(String shiftId) {
    return shifts
        .findById(shiftId)
        .map(s -> new ShiftView(s.getId(), s.getName(), s.getStartMinute(), s.getEndMinute()));
  }

  @Override
  public Optional<RoomView> room(String roomId) {
    return rooms
        .findById(roomId)
        .map(
            r ->
                new RoomView(
                    r.getId(),
                    r.getName(),
                    r.getGenderPolicy().name(),
                    r.getAllocationMode().name()));
  }

  @Override
  public Optional<PlanView> plan(String planId) {
    return plans
        .findById(planId)
        .map(
            p ->
                new PlanView(
                    p.getId(),
                    p.getName(),
                    p.getRoomId(),
                    p.getShiftId(),
                    p.getAllocationMode().name(),
                    p.getDurationDays(),
                    p.getPrice(),
                    p.getJoiningFee(),
                    p.getSecurityDeposit(),
                    p.isSecurityDepositRefundable()));
  }

  @Override
  public List<SeatView> seatsInRoom(String roomId) {
    return seats
        .findByTenantIdAndRoomIdOrderByRowAscColAsc(TenantContext.require(), roomId)
        .stream()
        .map(
            s ->
                new SeatView(
                    s.getId(),
                    s.getRoomId(),
                    s.getRow(),
                    s.getCol(),
                    s.getSeatNumber(),
                    s.getStatus().name()))
        .toList();
  }

  @Override
  public List<ShiftView> shifts() {
    return shifts.findByTenantIdOrderByStartMinuteAsc(TenantContext.require()).stream()
        .map(s -> new ShiftView(s.getId(), s.getName(), s.getStartMinute(), s.getEndMinute()))
        .toList();
  }

  @Override
  public long activeSeatCount() {
    return seats.countByTenantIdAndStatus(TenantContext.require(), SeatStatus.ACTIVE);
  }

  @Override
  public List<PlanView> activePlans() {
    return plans.findByTenantId(TenantContext.require()).stream()
        .filter(Plan::isActive)
        .map(
            p ->
                new PlanView(
                    p.getId(),
                    p.getName(),
                    p.getRoomId(),
                    p.getShiftId(),
                    p.getAllocationMode().name(),
                    p.getDurationDays(),
                    p.getPrice(),
                    p.getJoiningFee(),
                    p.getSecurityDeposit(),
                    p.isSecurityDepositRefundable()))
        .toList();
  }
}
