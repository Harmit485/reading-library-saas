package com.libraryapp.membership.internal.web;

import com.libraryapp.membership.internal.CsvMemberImporter;
import com.libraryapp.membership.internal.MembershipService;
import java.io.IOException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Bulk member import from a CSV (header row of field keys + data rows). Each row goes through the
 * same config-driven validation as a single registration; the response reports per-row
 * success/failure so the owner can fix and re-upload.
 */
@RestController
@RequestMapping("/api/members/import")
public class MemberImportController {

  private final CsvMemberImporter importer;
  private final MembershipService membershipService;

  public MemberImportController(CsvMemberImporter importer, MembershipService membershipService) {
    this.importer = importer;
    this.membershipService = membershipService;
  }

  @PostMapping
  public MembershipService.ImportSummary importCsv(@RequestParam("file") MultipartFile file)
      throws IOException {
    return membershipService.importRows(importer.parse(file.getBytes()));
  }
}
