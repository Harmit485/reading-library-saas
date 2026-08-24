package com.libraryapp.marketing.internal.web;

import com.libraryapp.marketing.internal.FacilityGalleryService;
import com.libraryapp.marketing.internal.FacilityPhoto;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Owner management of the public page's facility photo gallery. */
@RestController
@RequestMapping("/api/facility-gallery")
public class FacilityGalleryController {

  private final FacilityGalleryService service;

  public FacilityGalleryController(FacilityGalleryService service) {
    this.service = service;
  }

  @GetMapping
  public List<FacilityPhoto> list() {
    return service.list();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public FacilityPhoto upload(
      @RequestParam("file") MultipartFile file,
      @RequestParam(value = "caption", required = false) String caption,
      @RequestParam(value = "ordering", defaultValue = "0") int ordering)
      throws IOException {
    return service.upload(file.getBytes(), file.getContentType(), caption, ordering);
  }

  @GetMapping("/{id}/photo")
  public ResponseEntity<byte[]> photo(@PathVariable String id) {
    return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(service.photoBytes(id));
  }

  @DeleteMapping("/{id}")
  public void delete(@PathVariable String id) {
    service.delete(id);
  }
}
