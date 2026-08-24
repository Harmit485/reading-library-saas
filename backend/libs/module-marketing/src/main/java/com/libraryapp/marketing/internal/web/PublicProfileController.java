package com.libraryapp.marketing.internal.web;

import com.libraryapp.marketing.internal.PublicProfile;
import com.libraryapp.marketing.internal.PublicProfileService;
import java.util.List;
import org.springframework.web.bind.annotation.*;

/** Admin editing of the tenant's public-page content. */
@RestController
@RequestMapping("/api/public-profile")
public class PublicProfileController {

  private final PublicProfileService service;

  public PublicProfileController(PublicProfileService service) {
    this.service = service;
  }

  public record UpdateRequest(
      String tagline,
      String about,
      List<String> amenities,
      String timings,
      String address,
      String phone,
      String email,
      String mapsUrl) {}

  @GetMapping
  public PublicProfile get() {
    return service.getOrEmpty();
  }

  @PutMapping
  public PublicProfile update(@RequestBody UpdateRequest r) {
    return service.update(
        r.tagline(),
        r.about(),
        r.amenities(),
        r.timings(),
        r.address(),
        r.phone(),
        r.email(),
        r.mapsUrl());
  }
}
