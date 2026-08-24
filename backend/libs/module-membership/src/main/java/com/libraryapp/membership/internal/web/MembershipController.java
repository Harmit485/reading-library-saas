package com.libraryapp.membership.internal.web;

import com.libraryapp.membership.internal.Member;
import com.libraryapp.membership.internal.MemberKycArtifactService;
import com.libraryapp.membership.internal.MemberListItem;
import com.libraryapp.membership.internal.MembershipService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Member registration and lookup. Registration accepts a dynamic payload (the fields depend on the
 * tenant's configuration), validated server-side.
 */
@RestController
@RequestMapping("/api/members")
public class MembershipController {

  private final MembershipService membershipService;
  private final MemberKycArtifactService kycArtifacts;

  public MembershipController(
      MembershipService membershipService, MemberKycArtifactService kycArtifacts) {
    this.membershipService = membershipService;
    this.kycArtifacts = kycArtifacts;
  }

  public record RegisterResponse(String memberId, String membershipId) {}

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public RegisterResponse register(@RequestBody Map<String, Object> payload) {
    Member member = membershipService.register(payload);
    return new RegisterResponse(member.getId(), member.getMembershipId());
  }

  @GetMapping
  public List<MemberListItem> list() {
    return membershipService.list();
  }

  @GetMapping("/{id}")
  public Member get(@PathVariable String id) {
    return membershipService.get(id);
  }

  /** Edit a member. Dynamic payload re-validated against the tenant's config. */
  @PatchMapping("/{id}")
  public Member update(@PathVariable String id, @RequestBody Map<String, Object> payload) {
    return membershipService.update(id, payload);
  }

  /**
   * Audited reveal of the full (encrypted-at-rest) ID number. Owner-only — every call lands in the
   * audit log.
   */
  @GetMapping("/{id}/id-proof-number")
  @org.springframework.security.access.prepost.PreAuthorize(
      "hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public Map<String, String> revealIdProofNumber(@PathVariable String id) {
    return Map.of("idProofNumber", kycArtifacts.revealIdProofNumber(id));
  }

  /**
   * DPDP erasure: anonymize the member's personal data (audited). Blocked while a subscription is
   * active — cancel first.
   */
  @PostMapping("/{id}/erase")
  @org.springframework.security.access.prepost.PreAuthorize(
      "hasRole(T(com.libraryapp.platform.security.Roles).OWNER)")
  public Member erase(@PathVariable String id) {
    return membershipService.erase(id);
  }
}
