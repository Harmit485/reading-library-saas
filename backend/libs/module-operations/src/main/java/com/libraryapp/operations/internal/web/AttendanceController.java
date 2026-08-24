package com.libraryapp.operations.internal.web;

import com.libraryapp.operations.internal.Attendance;
import com.libraryapp.operations.internal.AttendanceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Reception operations: check-in/out (QR or manual search), live occupancy, and per-member calendar
 * + owner reports.
 */
@RestController
@RequestMapping("/api/attendance")
public class AttendanceController {

  private final AttendanceService attendanceService;

  public AttendanceController(AttendanceService attendanceService) {
    this.attendanceService = attendanceService;
  }

  public record CheckInRequest(@NotBlank String memberId, String source) {}

  public record MemberRef(@NotBlank String memberId) {}

  public record CloseResponse(int closed) {}

  @PostMapping("/checkin")
  public Attendance checkIn(@Valid @RequestBody CheckInRequest r) {
    return attendanceService.checkIn(r.memberId(), r.source());
  }

  @PostMapping("/checkout")
  public Attendance checkOut(@Valid @RequestBody MemberRef r) {
    return attendanceService.checkOut(r.memberId());
  }

  @GetMapping("/search")
  public List<AttendanceService.CheckInCandidate> search(@RequestParam String q) {
    return attendanceService.search(q);
  }

  @GetMapping("/live")
  public List<Attendance> live() {
    return attendanceService.live();
  }

  @GetMapping
  public List<Attendance> calendar(
      @RequestParam String memberId,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
    return attendanceService.calendar(memberId, from, to);
  }

  @GetMapping("/report")
  public List<AttendanceService.DailyCount> report(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
    return attendanceService.report(from, to);
  }

  @PostMapping("/close-open")
  public CloseResponse closeOpen() {
    return new CloseResponse(attendanceService.closeOpen());
  }
}
