package com.libraryapp.notifications.web;

import com.libraryapp.notifications.domain.InboxMessage;
import com.libraryapp.notifications.domain.InboxService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.Page;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications/inbox")
@Validated
public class InboxController {

  private final InboxService inbox;

  public InboxController(InboxService inbox) {
    this.inbox = inbox;
  }

  @GetMapping
  public Page<InboxMessage> list(
      @RequestParam(required = false) String recipientMemberId,
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
    return inbox.list(recipientMemberId, page, size);
  }
}
