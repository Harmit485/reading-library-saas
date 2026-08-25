package com.libraryapp.identity.internal;

import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.storage.FileStorage;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.ZoneOffset;
import java.util.Map;
import org.springframework.stereotype.Service;

/** The current (authenticated) tenant's own info — distinct from the public marketing profile. */
@Service
public class TenantSelfService {

  private final TenantRepository tenants;
  private final FileStorage fileStorage;
  private final AuditService audit;

  public TenantSelfService(TenantRepository tenants, FileStorage fileStorage, AuditService audit) {
    this.tenants = tenants;
    this.fileStorage = fileStorage;
    this.audit = audit;
  }

  public record TenantSummary(
      String id,
      String slug,
      String name,
      String address,
      String gstNumber,
      boolean hasLogo,
      String createdAt) {}

  /**
   * Fetched fresh on every call rather than cached in the login response, so a browser session
   * created before this field existed still gets a real value without requiring the user to log out
   * and back in.
   */
  public TenantSummary current() {
    return toSummary(getOrThrow());
  }

  public TenantSummary update(String name, String address, String gstNumber) {
    Tenant tenant = getOrThrow();
    tenant.setName(name);
    tenant.setAddress(address);
    tenant.setGstNumber(gstNumber);
    tenants.save(tenant);
    audit.record(
        AuditActions.TENANT_UPDATED,
        "Tenant",
        tenant.getId(),
        null,
        Map.of(
            "name",
            name,
            "address",
            String.valueOf(address),
            "gstNumber",
            String.valueOf(gstNumber)),
        "Updated library details");
    return toSummary(tenant);
  }

  public void uploadLogo(byte[] content, String contentType) {
    Tenant tenant = getOrThrow();
    String key = "tenants/" + tenant.getId() + "/logo";
    String type = contentType == null ? "image/png" : contentType;
    fileStorage.upload(key, content, type);
    tenant.setLogoKey(key);
    tenant.setLogoContentType(type);
    tenants.save(tenant);
  }

  public record Logo(byte[] content, String contentType) {}

  public Logo logo() {
    Tenant tenant = getOrThrow();
    if (tenant.getLogoKey() == null) {
      throw ApiException.notFound("No logo uploaded");
    }
    return new Logo(fileStorage.download(tenant.getLogoKey()), tenant.getLogoContentType());
  }

  private Tenant getOrThrow() {
    return tenants
        .findById(TenantContext.require())
        .orElseThrow(() -> ApiException.notFound("Tenant not found"));
  }

  private static TenantSummary toSummary(Tenant tenant) {
    String createdAt =
        tenant.getCreatedAt() != null
            ? tenant.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate().toString()
            : null;
    return new TenantSummary(
        tenant.getId(),
        tenant.getSlug(),
        tenant.getName(),
        tenant.getAddress(),
        tenant.getGstNumber(),
        tenant.getLogoKey() != null,
        createdAt);
  }
}
