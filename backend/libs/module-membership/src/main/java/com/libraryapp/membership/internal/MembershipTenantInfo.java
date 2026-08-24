package com.libraryapp.membership.internal;

import com.libraryapp.platform.tenant.TenantProvisionedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.stereotype.Component;

/**
 * The bit of tenant info membership needs — the library code used in membership IDs. Captured from
 * {@link TenantProvisionedEvent} so membership never has to call the identity module. {@code _id}
 * is the tenantId.
 */
@Document("membership_tenant_info")
public class MembershipTenantInfo {

  @Id private String id;
  private String libCode;

  public String getLibCode() {
    return libCode;
  }

  /** Records the lib code when a tenant is created. */
  @Component
  static class Listener {
    private final MongoTemplate mongoTemplate;

    Listener(MongoTemplate mongoTemplate) {
      this.mongoTemplate = mongoTemplate;
    }

    @EventListener
    public void on(TenantProvisionedEvent event) {
      MembershipTenantInfo info = new MembershipTenantInfo();
      info.id = event.tenantId();
      info.libCode = event.libCode();
      mongoTemplate.save(info);
    }
  }
}
