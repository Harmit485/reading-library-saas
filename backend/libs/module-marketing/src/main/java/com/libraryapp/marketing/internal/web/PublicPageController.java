package com.libraryapp.marketing.internal.web;

import com.libraryapp.identity.api.IdentityQuery;
import com.libraryapp.identity.api.TenantView;
import com.libraryapp.marketing.internal.FacilityGalleryService;
import com.libraryapp.marketing.internal.LeadService;
import com.libraryapp.marketing.internal.PublicPageService;
import com.libraryapp.marketing.internal.SuccessStoryService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.tenant.TenantContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.function.Function;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Unauthenticated public library page. The tenant is resolved from the URL slug (there is no
 * header/JWT here) and bound to the context for the request. Mapped under {@code /api/public/**},
 * which security permits.
 */
@RestController
@RequestMapping("/api/public")
public class PublicPageController {

  private final IdentityQuery identity;
  private final PublicPageService publicPage;
  private final SuccessStoryService stories;
  private final LeadService leads;
  private final FacilityGalleryService facilityGallery;

  public PublicPageController(
      IdentityQuery identity,
      PublicPageService publicPage,
      SuccessStoryService stories,
      LeadService leads,
      FacilityGalleryService facilityGallery) {
    this.identity = identity;
    this.publicPage = publicPage;
    this.stories = stories;
    this.leads = leads;
    this.facilityGallery = facilityGallery;
  }

  public record EnquiryRequest(
      @NotBlank String name, @NotBlank String mobile, String email, String message) {}

  @GetMapping("/{slug}")
  public PublicPageService.PublicPage page(@PathVariable String slug) {
    return inTenant(slug, publicPage::assemble);
  }

  @GetMapping("/{slug}/stories/{storyId}/photo")
  public ResponseEntity<byte[]> storyPhoto(
      @PathVariable String slug, @PathVariable String storyId) {
    byte[] bytes = inTenant(slug, t -> stories.publicPhotoBytes(storyId));
    return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(bytes);
  }

  @GetMapping("/{slug}/gallery/{photoId}/photo")
  public ResponseEntity<byte[]> galleryPhoto(
      @PathVariable String slug, @PathVariable String photoId) {
    byte[] bytes = inTenant(slug, t -> facilityGallery.photoBytes(photoId));
    return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(bytes);
  }

  @PostMapping("/{slug}/enquiry")
  public EnquiryResponse enquiry(@PathVariable String slug, @Valid @RequestBody EnquiryRequest r) {
    inTenant(slug, t -> leads.create(r.name(), r.mobile(), r.email(), r.message(), "public-page"));
    return new EnquiryResponse(true);
  }

  public record EnquiryResponse(boolean received) {}

  /** Resolve slug -> tenant, bind the context, run, and always clear it. */
  private <T> T inTenant(String slug, Function<TenantView, T> action) {
    TenantView tenant =
        identity
            .tenantBySlug(slug)
            .filter(t -> "ACTIVE".equals(t.status()))
            .orElseThrow(() -> ApiException.notFound("Library not found"));
    String previous = TenantContext.get();
    try {
      TenantContext.set(tenant.id());
      return action.apply(tenant);
    } finally {
      if (previous != null) {
        TenantContext.set(previous);
      } else {
        TenantContext.clear();
      }
    }
  }
}
