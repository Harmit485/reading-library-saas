package com.libraryapp.marketing.internal;

import com.libraryapp.platform.tenant.TenantAwareDocument;
import org.springframework.data.mongodb.core.mapping.Document;

/** An enquiry from the public page. */
@Document("leads")
public class Lead extends TenantAwareDocument {

  public static final String NEW = "NEW";
  public static final String CONTACTED = "CONTACTED";
  public static final String CONVERTED = "CONVERTED";
  public static final String LOST = "LOST";

  private String name;
  private String mobile;
  private String email;
  private String message;
  private String source;
  private String status = NEW;

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getMobile() {
    return mobile;
  }

  public void setMobile(String mobile) {
    this.mobile = mobile;
  }

  public String getEmail() {
    return email;
  }

  public void setEmail(String email) {
    this.email = email;
  }

  public String getMessage() {
    return message;
  }

  public void setMessage(String message) {
    this.message = message;
  }

  public String getSource() {
    return source;
  }

  public void setSource(String source) {
    this.source = source;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }
}
