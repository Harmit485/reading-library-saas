package com.libraryapp.expenses.internal.web;

import com.libraryapp.expenses.internal.Vendor;
import com.libraryapp.expenses.internal.VendorService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/vendors")
public class VendorController {

  private final VendorService service;

  public VendorController(VendorService service) {
    this.service = service;
  }

  public record AddRequest(@NotBlank String name, String phone, String note) {}

  @GetMapping
  public List<Vendor> list() {
    return service.list();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Vendor add(@Valid @RequestBody AddRequest r) {
    return service.add(r.name(), r.phone(), r.note());
  }
}
