package com.libraryapp.operations.api;

import java.util.List;
import java.util.Map;

/**
 * PUBLIC read API of the operations module. Added for the DPDP data-subject export: a member's
 * attendance history without exposing operations internals.
 */
public interface OperationsQuery {

  /**
   * A member's attendance records for the last {@code days} days as a self-contained bundle. Keys:
   * date, checkInAt, checkOutAt, status.
   */
  List<Map<String, Object>> attendanceByMember(String memberId, int days);
}
