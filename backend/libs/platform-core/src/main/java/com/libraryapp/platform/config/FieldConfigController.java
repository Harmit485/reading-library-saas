package com.libraryapp.platform.config;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves the effective field configuration for an entity to the frontend, which renders forms
 * dynamically from it (never hardcoding configurable fields). Tenant is resolved from the request
 * (header/subdomain/JWT).
 */
@RestController
@RequestMapping("/api/config")
public class FieldConfigController {

  private final FieldConfigService configService;

  public FieldConfigController(FieldConfigService configService) {
    this.configService = configService;
  }

  @GetMapping("/fields/{entity}")
  public List<FieldDefinition> fields(@PathVariable String entity) {
    return configService.resolve(entity);
  }
}
