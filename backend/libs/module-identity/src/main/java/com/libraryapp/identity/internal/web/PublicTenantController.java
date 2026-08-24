package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.Tenant;
import com.libraryapp.identity.internal.TenantRepository;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.storage.FileStorage;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Unauthenticated logo for a library's public page, resolved by slug — sits alongside {@code
 * PublicPageController} (module-marketing) under the same {@code /api/public/**} namespace, which
 * security permits by URL pattern regardless of which module owns the controller.
 */
@RestController
@RequestMapping("/api/public")
public class PublicTenantController {

  private final TenantRepository tenants;
  private final FileStorage fileStorage;

  public PublicTenantController(TenantRepository tenants, FileStorage fileStorage) {
    this.tenants = tenants;
    this.fileStorage = fileStorage;
  }

  @GetMapping("/{slug}/logo")
  public ResponseEntity<byte[]> logo(@PathVariable String slug) {
    Tenant tenant =
        tenants
            .findBySlug(slug)
            .filter(t -> "ACTIVE".equals(t.getStatus()))
            .orElseThrow(() -> ApiException.notFound("Library not found"));
    if (tenant.getLogoKey() == null) {
      throw ApiException.notFound("No logo uploaded");
    }
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(tenant.getLogoContentType()))
        .header(HttpHeaders.CACHE_CONTROL, "public, max-age=300")
        .body(fileStorage.download(tenant.getLogoKey()));
  }
}
