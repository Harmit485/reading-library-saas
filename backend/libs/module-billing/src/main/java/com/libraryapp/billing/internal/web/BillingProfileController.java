package com.libraryapp.billing.internal.web;

import com.libraryapp.billing.internal.BillingProfile;
import com.libraryapp.billing.internal.PaymentService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/billing/profile")
public class BillingProfileController {

  private final PaymentService paymentService;

  public BillingProfileController(PaymentService paymentService) {
    this.paymentService = paymentService;
  }

  public record UpdateProfileRequest(String legalName, String gstin, String address) {}

  @GetMapping
  public BillingProfile get() {
    return paymentService.profile();
  }

  @PutMapping
  public BillingProfile update(@RequestBody UpdateProfileRequest r) {
    return paymentService.updateProfile(r.legalName(), r.gstin(), r.address());
  }
}
