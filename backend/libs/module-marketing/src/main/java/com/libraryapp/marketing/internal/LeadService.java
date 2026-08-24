package com.libraryapp.marketing.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

@Service
public class LeadService {

  private final LeadRepository leads;

  public LeadService(LeadRepository leads) {
    this.leads = leads;
  }

  public Lead create(String name, String mobile, String email, String message, String source) {
    Lead lead = new Lead();
    lead.setName(name);
    lead.setMobile(mobile);
    lead.setEmail(email);
    lead.setMessage(message);
    lead.setSource(source == null ? "public-page" : source);
    return leads.save(lead);
  }

  public List<Lead> list() {
    return leads.findByTenantId(TenantContext.require());
  }

  public Lead update(String id, String name, String mobile, String email, String message) {
    Lead lead = leads.findById(id).orElseThrow(() -> ApiException.notFound("Lead not found"));
    if (name != null) {
      lead.setName(name);
    }
    if (mobile != null) {
      lead.setMobile(mobile);
    }
    if (email != null) {
      lead.setEmail(email);
    }
    if (message != null) {
      lead.setMessage(message);
    }
    return leads.save(lead);
  }

  /** The only statuses a lead can be in — anything else is a client error. */
  private static final Set<String> STATUSES =
      Set.of(Lead.NEW, Lead.CONTACTED, Lead.CONVERTED, Lead.LOST);

  public Lead updateStatus(String id, String status) {
    Lead lead = leads.findById(id).orElseThrow(() -> ApiException.notFound("Lead not found"));
    if (status == null || !STATUSES.contains(status)) {
      throw ApiException.badRequest(
          "Invalid lead status — allowed: " + String.join(", ", STATUSES));
    }
    lead.setStatus(status);
    return leads.save(lead);
  }
}
