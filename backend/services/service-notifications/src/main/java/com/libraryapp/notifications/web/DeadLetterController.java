package com.libraryapp.notifications.web;

import com.libraryapp.notifications.domain.DeadLetter;
import com.libraryapp.notifications.domain.DeadLetterRepository;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications/dead-letters")
public class DeadLetterController {

  private final DeadLetterRepository deadLetters;

  public DeadLetterController(DeadLetterRepository deadLetters) {
    this.deadLetters = deadLetters;
  }

  @GetMapping
  public List<DeadLetter> list() {
    return deadLetters.findByTenantIdOrderByCreatedAtDesc(TenantContext.require());
  }
}
