package com.libraryapp.marketing.internal;

import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * The tenant's public-page content (about / amenities / timings / contact). {@code _id} is the
 * tenantId. Owner-edited; read on the public page.
 */
@Document("public_profiles")
public class PublicProfile {

  @Id private String id;
  private String tagline;
  private String about;
  private List<String> amenities = new ArrayList<>();
  private String timings;
  private String address;
  private String phone;
  private String email;
  private String mapsUrl;

  public String getId() {
    return id;
  }

  public void setId(String id) {
    this.id = id;
  }

  public String getTagline() {
    return tagline;
  }

  public void setTagline(String tagline) {
    this.tagline = tagline;
  }

  public String getAbout() {
    return about;
  }

  public void setAbout(String about) {
    this.about = about;
  }

  public List<String> getAmenities() {
    return amenities;
  }

  public void setAmenities(List<String> amenities) {
    this.amenities = amenities;
  }

  public String getTimings() {
    return timings;
  }

  public void setTimings(String timings) {
    this.timings = timings;
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address;
  }

  public String getPhone() {
    return phone;
  }

  public void setPhone(String phone) {
    this.phone = phone;
  }

  public String getEmail() {
    return email;
  }

  public void setEmail(String email) {
    this.email = email;
  }

  public String getMapsUrl() {
    return mapsUrl;
  }

  public void setMapsUrl(String mapsUrl) {
    this.mapsUrl = mapsUrl;
  }
}
