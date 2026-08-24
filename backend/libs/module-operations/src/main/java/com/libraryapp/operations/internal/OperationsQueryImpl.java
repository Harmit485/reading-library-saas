package com.libraryapp.operations.internal;

import com.libraryapp.operations.api.OperationsQuery;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * Implements the operations public API over the internal attendance service, mapping to plain maps
 * so other modules never see operations entities.
 */
@Service
public class OperationsQueryImpl implements OperationsQuery {

  private final AttendanceService attendanceService;

  public OperationsQueryImpl(AttendanceService attendanceService) {
    this.attendanceService = attendanceService;
  }

  @Override
  public List<Map<String, Object>> attendanceByMember(String memberId, int days) {
    LocalDate today = LocalDate.now();
    return attendanceService.calendar(memberId, today.minusDays(days), today).stream()
        .<Map<String, Object>>map(
            a ->
                Map.of(
                    "date", String.valueOf(a.getDate()),
                    "checkInAt", String.valueOf(a.getCheckInAt()),
                    "checkOutAt", String.valueOf(a.getCheckOutAt()),
                    "status", String.valueOf(a.getStatus())))
        .toList();
  }
}
