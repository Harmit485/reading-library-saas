package com.libraryapp.billing.internal;

import com.libraryapp.platform.tenant.TenantProvisionedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.stereotype.Component;

/**
 * Tenant billing identity for receipts (legal name, GSTIN, address). Seeded from {@link
 * TenantProvisionedEvent} with the library name; the owner fills in GSTIN/address later. {@code
 * _id} is the tenantId.
 */
@Document("billing_profiles")
public class BillingProfile {

  @Id private String id;
  private String legalName;
  private String libCode;
  private String gstin;
  private String address;

  public String getLegalName() {
    return legalName;
  }

  public void setLegalName(String legalName) {
    this.legalName = legalName;
  }

  public String getLibCode() {
    return libCode;
  }

  public String getGstin() {
    return gstin;
  }

  public void setGstin(String gstin) {
    this.gstin = gstin;
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address;
  }

  @Component
  static class Listener {
    private final MongoTemplate mongoTemplate;

    Listener(MongoTemplate mongoTemplate) {
      this.mongoTemplate = mongoTemplate;
    }

    @EventListener
    public void on(TenantProvisionedEvent event) {
      BillingProfile p = new BillingProfile();
      p.id = event.tenantId();
      p.legalName = event.name();
      p.libCode = event.libCode();
      mongoTemplate.save(p);
    }
  }
}
