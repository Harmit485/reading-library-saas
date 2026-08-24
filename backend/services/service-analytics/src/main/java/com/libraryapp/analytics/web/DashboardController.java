package com.libraryapp.analytics.web;

import com.libraryapp.analytics.readmodel.MemberCount;
import com.libraryapp.platform.tenant.TenantContext;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only dashboard queries served from the CQRS read models — fast, and isolated from the
 * transactional write path. Reached through the gateway at {@code /api/analytics/**}.
 */
@RestController
@RequestMapping("/api/analytics")
public class DashboardController {

  private final MongoTemplate mongoTemplate;

  public DashboardController(MongoTemplate mongoTemplate) {
    this.mongoTemplate = mongoTemplate;
  }

  public record MemberCountResponse(String tenantId, long totalMembers) {}

  @GetMapping("/members/count")
  public MemberCountResponse memberCount() {
    String tenantId = TenantContext.require();
    MemberCount count = mongoTemplate.findById(tenantId, MemberCount.class);
    return new MemberCountResponse(tenantId, count == null ? 0 : count.getTotalMembers());
  }
}
