package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import java.time.Instant;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A success-gallery entry. Cannot be published without an explicit consent record ({@code
 * consentAt} + who gave it) — enforced in the service.
 */
@Document("success_stories")
public class SuccessStory extends TenantAwareDocument {

  private String memberId; // optional link to the member
  private String name;
  private String exam;
  private String rank; // e.g. "AIR 45"
  private int year;
  private String testimonial;
  private String videoUrl;
  private String photoKey;
  private String category;
  private boolean featured;
  private int ordering;
  private boolean published;

  // consent record
  private Instant consentAt;
  private String consentName;

  public String getMemberId() {
    return memberId;
  }

  public void setMemberId(String memberId) {
    this.memberId = memberId;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getExam() {
    return exam;
  }

  public void setExam(String exam) {
    this.exam = exam;
  }

  public String getRank() {
    return rank;
  }

  public void setRank(String rank) {
    this.rank = rank;
  }

  public int getYear() {
    return year;
  }

  public void setYear(int year) {
    this.year = year;
  }

  public String getTestimonial() {
    return testimonial;
  }

  public void setTestimonial(String testimonial) {
    this.testimonial = testimonial;
  }

  public String getVideoUrl() {
    return videoUrl;
  }

  public void setVideoUrl(String videoUrl) {
    this.videoUrl = videoUrl;
  }

  public String getPhotoKey() {
    return photoKey;
  }

  public void setPhotoKey(String photoKey) {
    this.photoKey = photoKey;
  }

  public String getCategory() {
    return category;
  }

  public void setCategory(String category) {
    this.category = category;
  }

  public boolean isFeatured() {
    return featured;
  }

  public void setFeatured(boolean featured) {
    this.featured = featured;
  }

  public int getOrdering() {
    return ordering;
  }

  public void setOrdering(int ordering) {
    this.ordering = ordering;
  }

  public boolean isPublished() {
    return published;
  }

  public void setPublished(boolean published) {
    this.published = published;
  }

  public Instant getConsentAt() {
    return consentAt;
  }

  public void setConsentAt(Instant consentAt) {
    this.consentAt = consentAt;
  }

  public String getConsentName() {
    return consentName;
  }

  public void setConsentName(String consentName) {
    this.consentName = consentName;
  }
}
