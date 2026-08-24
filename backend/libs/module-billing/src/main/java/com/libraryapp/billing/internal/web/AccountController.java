package com.libraryapp.billing.internal.web;

import com.libraryapp.billing.internal.AccountService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * A member's money position — what they have paid, what is still collectable, and what is
 * refundable right now. The reception desk uses it to pre-fill the amount on both the collect and
 * refund actions, so nobody has to work the figure out by hand.
 */
@RestController
public class AccountController {

  private final AccountService accounts;

  public AccountController(AccountService accounts) {
    this.accounts = accounts;
  }

  @GetMapping("/api/members/{memberId}/account")
  public AccountService.MemberAccount account(@PathVariable String memberId) {
    return accounts.forMember(memberId);
  }
}
