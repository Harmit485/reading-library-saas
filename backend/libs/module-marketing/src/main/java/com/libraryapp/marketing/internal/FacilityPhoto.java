package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.mapping.Document;

/** A facility photo shown in the public page's gallery carousel. Always public once uploaded. */
@Document("facility_photos")
public class FacilityPhoto extends TenantAwareDocument {

  private String photoKey;
  private String caption;
  private int ordering;

  public String getPhotoKey() {
    return photoKey;
  }

  public void setPhotoKey(String photoKey) {
    this.photoKey = photoKey;
  }

  public String getCaption() {
    return caption;
  }

  public void setCaption(String caption) {
    this.caption = caption;
  }

  public int getOrdering() {
    return ordering;
  }

  public void setOrdering(int ordering) {
    this.ordering = ordering;
  }
}
