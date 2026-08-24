package com.libraryapp.membership.internal.web;

import com.libraryapp.membership.internal.WaitlistEntry;
import com.libraryapp.membership.internal.WaitlistService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/waitlist")
public class WaitlistController {

  private final WaitlistService waitlistService;

  public WaitlistController(WaitlistService waitlistService) {
    this.waitlistService = waitlistService;
  }

  public record WaitlistRequest(
      @NotBlank String memberId, @NotBlank String roomId, @NotBlank String shiftId) {}

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public WaitlistEntry enqueue(@Valid @RequestBody WaitlistRequest r) {
    return waitlistService.enqueue(r.memberId(), r.roomId(), r.shiftId());
  }

  @GetMapping
  public List<WaitlistEntry> waiting(@RequestParam String roomId, @RequestParam String shiftId) {
    return waitlistService.waiting(roomId, shiftId);
  }
}
