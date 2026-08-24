package com.libraryapp.library.internal.web;

import com.libraryapp.library.internal.Shift;
import com.libraryapp.library.internal.ShiftService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/shifts")
public class ShiftController {

  private final ShiftService shiftService;

  public ShiftController(ShiftService shiftService) {
    this.shiftService = shiftService;
  }

  /** Times are minutes from midnight (e.g. 06:00 = 360). */
  public record CreateShiftRequest(
      @NotBlank String name, @Min(0) int startMinute, @Max(1440) int endMinute) {}

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ShiftService.CreateShiftResult create(@Valid @RequestBody CreateShiftRequest r) {
    return shiftService.create(r.name(), r.startMinute(), r.endMinute());
  }

  @GetMapping
  public List<Shift> list() {
    return shiftService.list();
  }

  public record UpdateShiftRequest(String name, Integer startMinute, Integer endMinute) {}

  @PatchMapping("/{id}")
  public Shift update(@PathVariable String id, @RequestBody UpdateShiftRequest r) {
    return shiftService.update(id, r.name(), r.startMinute(), r.endMinute());
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable String id) {
    shiftService.delete(id);
  }
}
