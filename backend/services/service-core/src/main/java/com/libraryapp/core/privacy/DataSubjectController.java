package com.libraryapp.core.privacy;

import com.libraryapp.billing.api.BillingQuery;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.operations.api.OperationsQuery;
import com.libraryapp.platform.common.ApiException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * DPDP data-subject export. Composes the member's personal data from every module that holds it —
 * profile + subscriptions (membership), payment history (billing), attendance (operations) —
 * through their public read APIs, exactly like the dashboard does. Returns a single JSON bundle the
 * library owner can hand to the data subject.
 */
@RestController
@PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
public class DataSubjectController {

  /** Attendance horizon for the export — everything the app retains. */
  private static final int ATTENDANCE_DAYS = 730;

  private final MembershipQuery membership;
  private final BillingQuery billing;
  private final OperationsQuery operations;

  public DataSubjectController(
      MembershipQuery membership, BillingQuery billing, OperationsQuery operations) {
    this.membership = membership;
    this.billing = billing;
    this.operations = operations;
  }

  @GetMapping("/api/members/{id}/export")
  public Map<String, Object> export(@PathVariable String id) {
    Map<String, Object> member =
        membership.memberExport(id).orElseThrow(() -> ApiException.notFound("Member not found"));
    Map<String, Object> bundle = new LinkedHashMap<>();
    bundle.put("exportedAt", Instant.now().toString());
    bundle.put("member", member);
    bundle.put("payments", billing.paymentsByMember(id));
    bundle.put("attendance", operations.attendanceByMember(id, ATTENDANCE_DAYS));
    return bundle;
  }
}
