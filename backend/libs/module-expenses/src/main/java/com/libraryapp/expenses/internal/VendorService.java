package com.libraryapp.expenses.internal;

import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class VendorService {

  private final VendorRepository vendors;

  public VendorService(VendorRepository vendors) {
    this.vendors = vendors;
  }

  public List<Vendor> list() {
    return vendors.findByTenantId(TenantContext.require());
  }

  public Vendor add(String name, String phone, String note) {
    Vendor v = new Vendor();
    v.setName(name);
    v.setPhone(phone);
    v.setNote(note);
    return vendors.save(v);
  }
}
