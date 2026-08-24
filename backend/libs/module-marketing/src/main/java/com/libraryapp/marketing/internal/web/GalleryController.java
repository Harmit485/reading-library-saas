package com.libraryapp.marketing.internal.web;

import com.libraryapp.marketing.internal.SuccessStory;
import com.libraryapp.marketing.internal.SuccessStoryService;
import com.libraryapp.membership.api.GalleryCandidate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Admin management of the success gallery. */
@RestController
@RequestMapping("/api/gallery")
public class GalleryController {

  private final SuccessStoryService service;

  public GalleryController(SuccessStoryService service) {
    this.service = service;
  }

  public record CreateRequest(
      String memberId,
      @NotBlank String name,
      String exam,
      String rank,
      @Min(2000) @Max(2100) int year,
      String testimonial,
      String videoUrl,
      String category,
      boolean featured,
      int ordering) {}

  public record UpdateRequest(
      String name,
      String exam,
      String rank,
      @Min(2000) @Max(2100) Integer year,
      String testimonial,
      String videoUrl,
      String category,
      Boolean featured,
      Integer ordering) {}

  public record ConsentRequest(@NotBlank String consentName) {}

  @GetMapping
  public List<SuccessStory> list() {
    return service.list();
  }

  @GetMapping("/candidates")
  public List<GalleryCandidate> candidates() {
    return service.candidates();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public SuccessStory create(@Valid @RequestBody CreateRequest r) {
    SuccessStory s = new SuccessStory();
    s.setMemberId(r.memberId());
    s.setName(r.name());
    s.setExam(r.exam());
    s.setRank(r.rank());
    s.setYear(r.year());
    s.setTestimonial(r.testimonial());
    s.setVideoUrl(r.videoUrl());
    s.setCategory(r.category());
    s.setFeatured(r.featured());
    s.setOrdering(r.ordering());
    return service.create(s);
  }

  @PatchMapping("/{id}")
  public SuccessStory update(@PathVariable String id, @Valid @RequestBody UpdateRequest r) {
    return service.update(
        id,
        r.name(),
        r.exam(),
        r.rank(),
        r.year(),
        r.testimonial(),
        r.videoUrl(),
        r.category(),
        r.featured(),
        r.ordering());
  }

  @PostMapping("/{id}/consent")
  public SuccessStory consent(@PathVariable String id, @Valid @RequestBody ConsentRequest r) {
    return service.recordConsent(id, r.consentName());
  }

  @PostMapping("/{id}/publish")
  public SuccessStory publish(@PathVariable String id) {
    return service.publish(id);
  }

  @PostMapping("/{id}/unpublish")
  public SuccessStory unpublish(@PathVariable String id) {
    return service.unpublish(id);
  }

  @PostMapping("/{id}/photo")
  public SuccessStory uploadPhoto(@PathVariable String id, @RequestParam("file") MultipartFile file)
      throws IOException {
    return service.uploadPhoto(id, file.getBytes(), file.getContentType());
  }

  @GetMapping("/{id}/photo")
  public ResponseEntity<byte[]> photo(@PathVariable String id) {
    return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(service.photoBytes(id));
  }
}
