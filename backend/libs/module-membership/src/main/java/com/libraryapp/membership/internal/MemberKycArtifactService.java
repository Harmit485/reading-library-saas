package com.libraryapp.membership.internal;

import com.libraryapp.platform.audit.AuditActions;
import com.libraryapp.platform.audit.AuditService;
import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.crypto.FieldCipher;
import com.libraryapp.platform.storage.FileStorage;
import com.libraryapp.platform.tenant.TenantContext;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * A member's KYC artifacts — photo, ID scan, QR code, ID-card PDF, and the encrypted/masked ID
 * proof number. Split out of {@link MembershipService}, which owns registration and lookup instead.
 */
@Service
public class MemberKycArtifactService {

  private final MemberRepository members;
  private final FileStorage fileStorage;
  private final QrService qrService;
  private final IdCardPdfService idCardPdfService;
  private final FieldCipher fieldCipher;
  private final AuditService audit;

  public MemberKycArtifactService(
      MemberRepository members,
      FileStorage fileStorage,
      QrService qrService,
      IdCardPdfService idCardPdfService,
      FieldCipher fieldCipher,
      AuditService audit) {
    this.members = members;
    this.fileStorage = fileStorage;
    this.qrService = qrService;
    this.idCardPdfService = idCardPdfService;
    this.fieldCipher = fieldCipher;
    this.audit = audit;
  }

  public Member attachPhoto(String memberId, byte[] content, String contentType) {
    Member member = get(memberId);
    String key = mediaKey(memberId, "photo");
    fileStorage.upload(key, content, contentType == null ? "image/jpeg" : contentType);
    member.setPhotoKey(key);
    return members.save(member);
  }

  public Member attachIdProof(String memberId, byte[] content, String contentType) {
    Member member = get(memberId);
    String key = mediaKey(memberId, "id-proof");
    fileStorage.upload(key, content, contentType == null ? "image/jpeg" : contentType);
    member.setIdProofFileKey(key);
    member.setIdProofVerifiedPendingUpload(false);
    return members.save(member);
  }

  public byte[] photoBytes(String memberId) {
    Member member = get(memberId);
    if (member.getPhotoKey() == null) {
      throw ApiException.notFound("No photo on file");
    }
    return fileStorage.download(member.getPhotoKey());
  }

  public byte[] qrPng(String memberId) {
    return qrService.pngFor(get(memberId).getMembershipId());
  }

  public byte[] idCardPdf(String memberId) {
    Member member = get(memberId);
    return idCardPdfService.build(member, qrService.pngFor(member.getMembershipId()));
  }

  /**
   * Decrypt and return the member's full ID number. Every call is written to the audit log —
   * reading Aadhaar in the clear is itself a sensitive action.
   */
  public String revealIdProofNumber(String memberId) {
    Member member = get(memberId);
    if (member.getIdProofNumberEncrypted() == null) {
      throw ApiException.notFound("No full ID number on record (stored masked-only)");
    }
    String number = fieldCipher.decrypt(member.getIdProofNumberEncrypted());
    audit.record(
        AuditActions.ID_PROOF_REVEALED,
        "Member",
        memberId,
        null,
        Map.of("masked", String.valueOf(member.getIdProofNumberMasked())),
        "Revealed full ID number of " + member.getFullName());
    return number;
  }

  /**
   * The full ID number never rests in plaintext: it is removed from {@code customFields}, stored
   * masked for display, and — when the field cipher is configured ({@code AADHAAR_ENC_KEY}) — kept
   * AES-GCM encrypted for the audited reveal endpoint. Without a key only the mask survives. Called
   * by {@link MembershipService#register} and {@link MembershipService#update} before the member is
   * saved.
   */
  void secureIdProofNumber(Member member) {
    Object raw = member.getCustomFields().remove("idProofNumber");
    String number = asText(raw);
    if (number == null || number.isBlank()) {
      return;
    }
    if (number.length() >= 4) {
      String last4 = number.substring(number.length() - 4);
      member.setIdProofNumberMasked("XXXX XXXX " + last4);
    }
    if (fieldCipher.isEnabled()) {
      member.setIdProofNumberEncrypted(fieldCipher.encrypt(number));
    }
  }

  /**
   * Removes every KYC artifact (uploaded files and the masked/encrypted ID number) from storage and
   * from {@code member}, in place. Called by {@link MembershipService#erase} — the caller still
   * owns the rest of the anonymization and the audit record.
   */
  void deleteArtifacts(Member member) {
    if (member.getPhotoKey() != null) {
      fileStorage.delete(member.getPhotoKey());
      member.setPhotoKey(null);
    }
    if (member.getIdProofFileKey() != null) {
      fileStorage.delete(member.getIdProofFileKey());
      member.setIdProofFileKey(null);
    }
    member.setIdProofNumberMasked(null);
    member.setIdProofNumberEncrypted(null);
    member.setIdProofVerifiedPendingUpload(false);
  }

  private Member get(String memberId) {
    return members.findById(memberId).orElseThrow(() -> ApiException.notFound("Member not found"));
  }

  private String mediaKey(String memberId, String kind) {
    return "tenants/" + TenantContext.require() + "/members/" + memberId + "/" + kind;
  }

  private String asText(Object value) {
    return value == null ? null : value.toString();
  }
}
