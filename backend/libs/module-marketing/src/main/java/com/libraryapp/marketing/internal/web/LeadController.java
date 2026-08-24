package com.libraryapp.marketing.internal.web;

import com.libraryapp.marketing.internal.Lead;
import com.libraryapp.marketing.internal.LeadService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.web.bind.annotation.*;

/** Admin management of enquiries (leads). */
@RestController
@RequestMapping("/api/leads")
public class LeadController {

  private final LeadService leads;

  public LeadController(LeadService leads) {
    this.leads = leads;
  }

  public record StatusRequest(@NotBlank String status) {}

  public record UpdateRequest(String name, String mobile, String email, String message) {}

  @GetMapping
  public List<Lead> list() {
    return leads.list();
  }

  @PatchMapping("/{id}")
  public Lead update(@PathVariable String id, @Valid @RequestBody UpdateRequest r) {
    return leads.update(id, r.name(), r.mobile(), r.email(), r.message());
  }

  @PostMapping("/{id}/status")
  public Lead status(@PathVariable String id, @Valid @RequestBody StatusRequest r) {
    return leads.updateStatus(id, r.status());
  }
}
