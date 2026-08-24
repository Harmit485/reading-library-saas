package com.libraryapp.core.reminder;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Manual trigger for expiry reminders (also runs daily on a schedule). */
@RestController
@RequestMapping("/api/reminders")
public class ReminderController {

  private final ExpiryReminderService reminders;

  public ReminderController(ExpiryReminderService reminders) {
    this.reminders = reminders;
  }

  public record RunResponse(int published) {}

  @PostMapping("/run")
  public RunResponse run() {
    return new RunResponse(reminders.runForCurrentTenant());
  }
}
