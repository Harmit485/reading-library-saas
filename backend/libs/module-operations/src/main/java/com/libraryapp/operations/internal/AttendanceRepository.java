package com.libraryapp.operations.internal;

import com.libraryapp.platform.tenant.TenantAwareRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.Query;

public interface AttendanceRepository extends TenantAwareRepository<Attendance> {

  Optional<Attendance> findByTenantIdAndMemberIdAndStatus(
      String tenantId, String memberId, String status);

  List<Attendance> findByTenantIdAndStatus(String tenantId, String status);

  List<Attendance> findByTenantIdAndRoomIdAndStatus(String tenantId, String roomId, String status);

  // Inclusive date range on ISO strings. Derived queries can't put two bounds on
  // one field in Mongo, so use an explicit @Query with $gte/$lte.
  @Query("{ 'tenantId': ?0, 'memberId': ?1, 'date': { $gte: ?2, $lte: ?3 } }")
  List<Attendance> findMemberInRange(String tenantId, String memberId, String from, String to);

  @Query("{ 'tenantId': ?0, 'date': { $gte: ?1, $lte: ?2 } }")
  List<Attendance> findInRange(String tenantId, String from, String to);
}
