package com.libraryapp.membership.internal.web;

import com.libraryapp.membership.internal.MemberKycArtifactService;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * KYC media for a member: photo and ID-proof upload (webcam capture or disk upload — both arrive
 * here as multipart), plus generated QR and ID-card PDF.
 */
@RestController
@RequestMapping("/api/members/{id}")
public class MemberMediaController {

  private final MemberKycArtifactService kycArtifacts;

  public MemberMediaController(MemberKycArtifactService kycArtifacts) {
    this.kycArtifacts = kycArtifacts;
  }

  public record MediaResponse(String memberId, boolean idProofPending) {}

  @PostMapping("/photo")
  public MediaResponse uploadPhoto(
      @PathVariable String id, @RequestParam("file") MultipartFile file) throws IOException {
    var m = kycArtifacts.attachPhoto(id, file.getBytes(), file.getContentType());
    return new MediaResponse(m.getId(), m.isIdProofVerifiedPendingUpload());
  }

  @PostMapping("/id-proof")
  public MediaResponse uploadIdProof(
      @PathVariable String id, @RequestParam("file") MultipartFile file) throws IOException {
    var m = kycArtifacts.attachIdProof(id, file.getBytes(), file.getContentType());
    return new MediaResponse(m.getId(), m.isIdProofVerifiedPendingUpload());
  }

  @GetMapping("/photo")
  public ResponseEntity<byte[]> photo(@PathVariable String id) {
    return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(kycArtifacts.photoBytes(id));
  }

  @GetMapping("/qr.png")
  public ResponseEntity<byte[]> qr(@PathVariable String id) {
    return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(kycArtifacts.qrPng(id));
  }

  @GetMapping("/id-card.pdf")
  public ResponseEntity<byte[]> idCard(@PathVariable String id) {
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_PDF)
        .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"id-card.pdf\"")
        .body(kycArtifacts.idCardPdf(id));
  }
}
