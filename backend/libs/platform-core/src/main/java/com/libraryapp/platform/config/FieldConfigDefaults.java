package com.libraryapp.platform.config;

import static com.libraryapp.platform.config.FieldDefinition.known;

import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Seeded, out-of-the-box field defaults per configurable entity, so a new tenant works immediately
 * and can then override. Defaults follow the FRD (see docs/CONFIG.md). More entities (subscription,
 * expense) are added with their milestones.
 */
@Component
public class FieldConfigDefaults {

  private static final Map<String, List<FieldDefinition>> DEFAULTS =
      Map.of("student", studentDefaults());

  public Set<String> entities() {
    return DEFAULTS.keySet();
  }

  /** Defaults for an entity, or an empty list if the entity is unknown. */
  public List<FieldDefinition> forEntity(String entity) {
    return DEFAULTS.getOrDefault(entity, List.of());
  }

  private static List<FieldDefinition> studentDefaults() {
    return List.of(
        // --- mandatory by default ---
        known("fullName", "Full name", FieldType.TEXT, true),
        known("dob", "Date of birth", FieldType.DATE, true),
        new FieldDefinition(
            "gender",
            "Gender",
            FieldType.DROPDOWN,
            true,
            true,
            null,
            null,
            List.of("MALE", "FEMALE", "OTHER"),
            false),
        new FieldDefinition(
            "primaryMobile",
            "Primary mobile",
            FieldType.TEXT,
            true,
            true,
            "10-digit mobile number",
            "^[6-9]\\d{9}$",
            List.of(),
            false),
        known("permanentAddress", "Permanent address", FieldType.TEXT, true),
        known("guardianName", "Guardian name", FieldType.TEXT, true),
        new FieldDefinition(
            "guardianMobile",
            "Guardian mobile",
            FieldType.TEXT,
            true,
            true,
            "10-digit mobile number",
            "^[6-9]\\d{9}$",
            List.of(),
            false),
        new FieldDefinition(
            "idProofType",
            "ID proof type",
            FieldType.DROPDOWN,
            true,
            true,
            null,
            null,
            List.of("AADHAAR", "PAN", "VOTER_ID", "DRIVING_LICENSE", "COLLEGE_ID", "PASSPORT"),
            false),
        known("houseRulesAck", "House rules acknowledged", FieldType.BOOLEAN, true),
        known("termsAccepted", "Terms & conditions accepted", FieldType.BOOLEAN, true),

        // --- optional by default ---
        new FieldDefinition(
            "email",
            "Email",
            FieldType.TEXT,
            false,
            true,
            null,
            "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$",
            List.of(),
            false),
        known("alternateMobile", "Alternate mobile", FieldType.TEXT, false),
        known("bloodGroup", "Blood group", FieldType.TEXT, false),
        known("education", "Education", FieldType.TEXT, false),
        known("targetExam", "Target exam", FieldType.TEXT, false),
        known("reference", "Reference", FieldType.TEXT, false),
        new FieldDefinition(
            "source",
            "How did you hear about us",
            FieldType.DROPDOWN,
            false,
            true,
            null,
            null,
            List.of("WALK_IN", "FRIEND", "SOCIAL_MEDIA", "ADVERTISEMENT", "OTHER"),
            false),
        known("marketingConsent", "Marketing consent", FieldType.BOOLEAN, false),
        known("photoConsent", "Photo publication consent", FieldType.BOOLEAN, false));
  }
}
