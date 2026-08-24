package com.libraryapp.identity.internal.web;

import com.libraryapp.identity.internal.TenantSelfService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/tenant")
public class TenantController {

  private final TenantSelfService tenantSelfService;

  public TenantController(TenantSelfService tenantSelfService) {
    this.tenantSelfService = tenantSelfService;
  }

  @GetMapping
  public TenantSelfService.TenantSummary current() {
    return tenantSelfService.current();
  }

  public record UpdateTenantRequest(@NotBlank String name, String address, String gstNumber) {}

  @PutMapping
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public TenantSelfService.TenantSummary update(@Valid @RequestBody UpdateTenantRequest request) {
    return tenantSelfService.update(request.name(), request.address(), request.gstNumber());
  }

  @PostMapping("/logo")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public void uploadLogo(@RequestParam("file") MultipartFile file) throws IOException {
    tenantSelfService.uploadLogo(file.getBytes(), file.getContentType());
  }

  /** Any authenticated member of the tenant can view the library's own logo (e.g. in the nav). */
  @GetMapping("/logo")
  public ResponseEntity<byte[]> logo() {
    var logo = tenantSelfService.logo();
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(logo.contentType()))
        .header(HttpHeaders.CACHE_CONTROL, "private, max-age=300")
        .body(logo.content());
  }
}
