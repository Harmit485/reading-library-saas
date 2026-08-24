package com.libraryapp.marketing.internal;

import com.libraryapp.identity.api.TenantView;
import com.libraryapp.library.api.LibraryQuery;
import com.libraryapp.library.api.PlanView;
import com.libraryapp.membership.api.MembershipQuery;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Assembles the public-facing library page from the current tenant's data. The controller has
 * already resolved the slug and bound the tenant to the context. Availability is deliberately
 * aggregate (seats free, not which seats).
 */
@Service
public class PublicPageService {

  private final LibraryQuery library;
  private final MembershipQuery membership;
  private final PublicProfileService profiles;
  private final SuccessStoryService stories;
  private final FacilityGalleryService facilityGallery;

  public PublicPageService(
      LibraryQuery library,
      MembershipQuery membership,
      PublicProfileService profiles,
      SuccessStoryService stories,
      FacilityGalleryService facilityGallery) {
    this.library = library;
    this.membership = membership;
    this.profiles = profiles;
    this.stories = stories;
    this.facilityGallery = facilityGallery;
  }

  public record PublicLibrary(
      String name,
      String tagline,
      String about,
      List<String> amenities,
      String timings,
      String address,
      String phone,
      String email,
      String mapsUrl,
      boolean hasLogo) {}

  public record PublicGalleryPhoto(String id, String caption) {}

  public record PublicPlan(String name, BigDecimal price, int durationDays) {}

  public record PublicStory(
      String id,
      String name,
      String exam,
      String rank,
      int year,
      String testimonial,
      String videoUrl,
      boolean hasPhoto) {}

  public record Availability(long totalSeats, long occupied, long available) {}

  public record PublicPage(
      PublicLibrary library,
      List<PublicPlan> plans,
      List<PublicStory> stories,
      List<PublicGalleryPhoto> galleryPhotos,
      Availability availability) {}

  public PublicPage assemble(TenantView tenant) {
    PublicProfile p = profiles.getFor(tenant.id());
    PublicLibrary lib =
        new PublicLibrary(
            tenant.name(),
            p.getTagline(),
            p.getAbout(),
            p.getAmenities(),
            p.getTimings(),
            p.getAddress(),
            p.getPhone(),
            p.getEmail(),
            p.getMapsUrl(),
            tenant.hasLogo());

    List<PublicPlan> plans = library.activePlans().stream().map(this::toPublicPlan).toList();

    List<PublicStory> published =
        stories.listPublished().stream()
            .map(
                s ->
                    new PublicStory(
                        s.getId(),
                        s.getName(),
                        s.getExam(),
                        s.getRank(),
                        s.getYear(),
                        s.getTestimonial(),
                        s.getVideoUrl(),
                        s.getPhotoKey() != null))
            .toList();

    long total = library.activeSeatCount();
    long occupied = membership.occupiedSeatCount();
    Availability availability = new Availability(total, occupied, Math.max(0, total - occupied));

    List<PublicGalleryPhoto> gallery =
        facilityGallery.list().stream()
            .map(g -> new PublicGalleryPhoto(g.getId(), g.getCaption()))
            .toList();

    return new PublicPage(lib, plans, published, gallery, availability);
  }

  private PublicPlan toPublicPlan(PlanView plan) {
    return new PublicPlan(plan.name(), plan.price(), plan.durationDays());
  }
}
