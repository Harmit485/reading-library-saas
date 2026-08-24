package com.libraryapp.platform.audit;

import com.libraryapp.platform.tenant.TenantContext;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only view of the tenant's audit trail, for owners. There is no write endpoint — audit events
 * are only ever produced as a side effect of the actions they record.
 */
@RestController
@RequestMapping("/api/audit")
@PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
@Validated
public class AuditController {

  private final AuditEventRepository repository;

  public AuditController(AuditEventRepository repository) {
    this.repository = repository;
  }

  @GetMapping
  public Page<AuditEvent> list(
      @RequestParam(required = false) String action,
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
    String tenantId = TenantContext.require();
    PageRequest pageable = PageRequest.of(page, size);
    return action == null || action.isBlank()
        ? repository.findByTenantIdOrderByAtDesc(tenantId, pageable)
        : repository.findByTenantIdAndActionOrderByAtDesc(tenantId, action, pageable);
  }
}
