package com.libraryapp.marketing.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.storage.FileStorage;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Facility photos shown on the public page's gallery carousel — distinct from {@link
 * SuccessStoryService}'s member-achiever gallery. No draft/consent gating: every uploaded photo is
 * immediately public, since it's the owner's own facility, not a member's likeness.
 */
@Service
public class FacilityGalleryService {

  private final FacilityPhotoRepository photos;
  private final FileStorage fileStorage;

  public FacilityGalleryService(FacilityPhotoRepository photos, FileStorage fileStorage) {
    this.photos = photos;
    this.fileStorage = fileStorage;
  }

  public List<FacilityPhoto> list() {
    return photos.findByTenantIdOrderByOrderingAsc(TenantContext.require());
  }

  public FacilityPhoto upload(byte[] content, String contentType, String caption, int ordering) {
    FacilityPhoto photo = new FacilityPhoto();
    photo.setCaption(caption);
    photo.setOrdering(ordering);
    photo = photos.save(photo);

    String key = "tenants/" + TenantContext.require() + "/facility-photos/" + photo.getId();
    fileStorage.upload(key, content, contentType == null ? "image/jpeg" : contentType);
    photo.setPhotoKey(key);
    return photos.save(photo);
  }

  public byte[] photoBytes(String id) {
    FacilityPhoto photo = get(id);
    if (photo.getPhotoKey() == null) {
      throw ApiException.notFound("No photo on file");
    }
    return fileStorage.download(photo.getPhotoKey());
  }

  public void delete(String id) {
    FacilityPhoto photo = get(id);
    if (photo.getPhotoKey() != null) {
      fileStorage.delete(photo.getPhotoKey());
    }
    photos.delete(photo);
  }

  private FacilityPhoto get(String id) {
    return photos.findById(id).orElseThrow(() -> ApiException.notFound("Photo not found"));
  }
}
