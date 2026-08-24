package com.libraryapp.notifications.web;

import com.libraryapp.notifications.template.TemplateService;
import com.libraryapp.platform.tenant.TenantContext;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications/templates")
public class TemplateController {

  private final TemplateService templates;

  public TemplateController(TemplateService templates) {
    this.templates = templates;
  }

  public record UpdateRequest(@NotBlank String title, @NotBlank String body) {}

  @GetMapping
  public List<TemplateService.ResolvedTemplate> list() {
    return templates.list();
  }

  /** Owner-only: these templates are shown to every member in the tenant. */
  @PutMapping("/{eventType}")
  @PreAuthorize("hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public TemplateService.ResolvedTemplate update(
      @PathVariable String eventType, @RequestBody UpdateRequest r) {
    return templates.saveOverride(eventType, r.title(), r.body());
  }

  @GetMapping("/{eventType}/preview")
  public TemplateService.ResolvedTemplate preview(@PathVariable String eventType) {
    return templates.resolve(TenantContext.require(), eventType);
  }
}
