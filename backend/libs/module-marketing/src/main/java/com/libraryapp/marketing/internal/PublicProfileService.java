package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class PublicProfileService {

  private final PublicProfileRepository profiles;

  public PublicProfileService(PublicProfileRepository profiles) {
    this.profiles = profiles;
  }

  public PublicProfile getOrEmpty() {
    return getFor(TenantContext.require());
  }

  public PublicProfile getFor(String tenantId) {
    return profiles
        .findById(tenantId)
        .orElseGet(
            () -> {
              PublicProfile p = new PublicProfile();
              p.setId(tenantId);
              return p;
            });
  }

  public PublicProfile update(
      String tagline,
      String about,
      List<String> amenities,
      String timings,
      String address,
      String phone,
      String email,
      String mapsUrl) {
    PublicProfile p = getOrEmpty();
    p.setTagline(tagline);
    p.setAbout(about);
    p.setAmenities(amenities == null ? List.of() : amenities);
    p.setTimings(timings);
    p.setAddress(address);
    p.setPhone(phone);
    p.setEmail(email);
    p.setMapsUrl(mapsUrl);
    return profiles.save(p);
  }
}
