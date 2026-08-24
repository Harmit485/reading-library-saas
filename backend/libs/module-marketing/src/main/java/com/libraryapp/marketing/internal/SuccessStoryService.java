package com.libraryapp.marketing.internal;

import com.libraryapp.membership.api.GalleryCandidate;
import com.libraryapp.membership.api.MembershipQuery;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.storage.FileStorage;
import com.libraryapp.platform.tenant.TenantContext;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Success gallery. A story cannot be published without an explicit, timestamped consent record —
 * the publish call enforces it.
 */
@Service
public class SuccessStoryService {

  private final SuccessStoryRepository stories;
  private final FileStorage fileStorage;
  private final MembershipQuery membership;

  public SuccessStoryService(
      SuccessStoryRepository stories, FileStorage fileStorage, MembershipQuery membership) {
    this.stories = stories;
    this.fileStorage = fileStorage;
    this.membership = membership;
  }

  public SuccessStory create(SuccessStory story) {
    story.setPublished(false); // always starts as a draft
    story.setConsentAt(null);
    return stories.save(story);
  }

  public SuccessStory update(
      String id,
      String name,
      String exam,
      String rank,
      Integer year,
      String testimonial,
      String videoUrl,
      String category,
      Boolean featured,
      Integer ordering) {
    SuccessStory s = get(id);
    if (name != null) {
      s.setName(name);
    }
    if (exam != null) {
      s.setExam(exam);
    }
    if (rank != null) {
      s.setRank(rank);
    }
    if (year != null) {
      s.setYear(year);
    }
    if (testimonial != null) {
      s.setTestimonial(testimonial);
    }
    if (videoUrl != null) {
      s.setVideoUrl(videoUrl);
    }
    if (category != null) {
      s.setCategory(category);
    }
    if (featured != null) {
      s.setFeatured(featured);
    }
    if (ordering != null) {
      s.setOrdering(ordering);
    }
    return stories.save(s);
  }

  public List<SuccessStory> list() {
    return stories.findByTenantIdOrderByOrderingAsc(TenantContext.require());
  }

  public List<SuccessStory> listPublished() {
    return stories.findByTenantIdAndPublishedOrderByOrderingAsc(TenantContext.require(), true);
  }

  public List<GalleryCandidate> candidates() {
    return membership.galleryCandidates();
  }

  public SuccessStory recordConsent(String id, String consentName) {
    SuccessStory s = get(id);
    s.setConsentAt(Instant.now());
    s.setConsentName(consentName);
    return stories.save(s);
  }

  public SuccessStory publish(String id) {
    SuccessStory s = get(id);
    if (s.getConsentAt() == null) {
      throw ApiException.badRequest("Consent is required before publishing a success story");
    }
    s.setPublished(true);
    return stories.save(s);
  }

  public SuccessStory unpublish(String id) {
    SuccessStory s = get(id);
    s.setPublished(false);
    return stories.save(s);
  }

  public SuccessStory uploadPhoto(String id, byte[] content, String contentType) {
    SuccessStory s = get(id);
    String key = "tenants/" + TenantContext.require() + "/stories/" + id + "/photo";
    fileStorage.upload(key, content, contentType == null ? "image/jpeg" : contentType);
    s.setPhotoKey(key);
    return stories.save(s);
  }

  public byte[] photoBytes(String id) {
    SuccessStory s = get(id);
    if (s.getPhotoKey() == null) {
      throw ApiException.notFound("No photo on file");
    }
    return fileStorage.download(s.getPhotoKey());
  }

  /**
   * The public, unauthenticated path to a story photo. Unlike {@link #photoBytes}, this refuses
   * anything not published — an unpublished story hasn't necessarily even recorded consent yet, so
   * its photo must never be reachable by an anonymous caller who merely guesses the storyId.
   */
  public byte[] publicPhotoBytes(String id) {
    SuccessStory s = get(id);
    if (!s.isPublished()) {
      throw ApiException.notFound("Story not found");
    }
    if (s.getPhotoKey() == null) {
      throw ApiException.notFound("No photo on file");
    }
    return fileStorage.download(s.getPhotoKey());
  }

  public SuccessStory get(String id) {
    return stories.findById(id).orElseThrow(() -> ApiException.notFound("Story not found"));
  }
}
