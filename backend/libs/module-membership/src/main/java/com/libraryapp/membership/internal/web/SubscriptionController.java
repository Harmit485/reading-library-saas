package com.libraryapp.membership.internal.web;

import com.libraryapp.membership.internal.Subscription;
import com.libraryapp.membership.internal.SubscriptionLifecycleService;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/subscriptions")
public class SubscriptionController {

  private final SubscriptionLifecycleService subscriptions;

  public SubscriptionController(SubscriptionLifecycleService subscriptions) {
    this.subscriptions = subscriptions;
  }

  public record TransferRequest(@NotBlank String seatId) {}

  public record CancelResponse(BigDecimal refundAmount) {}

  @GetMapping
  public List<Subscription> list(@RequestParam(required = false) String memberId) {
    return subscriptions.list(memberId);
  }

  @PostMapping("/{id}/cancel")
  public CancelResponse cancel(@PathVariable String id) {
    return new CancelResponse(subscriptions.cancel(id));
  }

  @PostMapping("/{id}/pause")
  public Subscription pause(@PathVariable String id) {
    return subscriptions.pause(id);
  }

  @PostMapping("/{id}/resume")
  public Subscription resume(@PathVariable String id) {
    return subscriptions.resume(id);
  }

  @PostMapping("/{id}/transfer")
  public Subscription transfer(@PathVariable String id, @RequestBody TransferRequest r) {
    return subscriptions.transfer(id, r.seatId());
  }
}
