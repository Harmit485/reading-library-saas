package com.libraryapp.membership.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.common.PdfTextSanitizer;
import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;

/**
 * Renders a downloadable digital ID card (single card-sized PDF page) with the member's name,
 * membership ID, and QR code.
 */
@Service
public class IdCardPdfService {

  private static final float W = 320f;
  private static final float H = 200f;

  public byte[] build(Member member, byte[] qrPng) {
    try (PDDocument doc = new PDDocument()) {
      PDPage page = new PDPage(new PDRectangle(W, H));
      doc.addPage(page);

      PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
      PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

      try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
        text(cs, bold, 12, 18, H - 28, "READING LIBRARY");
        line(cs, 18, H - 38, W - 18, H - 38);

        text(cs, bold, 15, 18, H - 70, member.getFullName());
        text(cs, regular, 10, 18, H - 90, "ID: " + member.getMembershipId());
        if (member.getPrimaryMobile() != null) {
          text(cs, regular, 10, 18, H - 106, "Mobile: " + member.getPrimaryMobile());
        }
        if (member.getIdProofNumberMasked() != null) {
          text(cs, regular, 9, 18, H - 122, "ID proof: " + member.getIdProofNumberMasked());
        }

        PDImageXObject qr = PDImageXObject.createFromByteArray(doc, qrPng, "qr");
        cs.drawImage(qr, W - 108, 24, 90, 90);
        text(cs, regular, 7, W - 108, 14, "Scan at reception");
      }

      ByteArrayOutputStream out = new ByteArrayOutputStream();
      doc.save(out);
      return out.toByteArray();
    } catch (Exception e) {
      throw ApiException.internal("Failed to build ID card PDF", e);
    }
  }

  private void text(
      PDPageContentStream cs, PDType1Font font, float size, float x, float y, String s)
      throws java.io.IOException {
    cs.beginText();
    cs.setFont(font, size);
    cs.newLineAtOffset(x, y);
    cs.showText(PdfTextSanitizer.sanitize(s));
    cs.endText();
  }

  private void line(PDPageContentStream cs, float x1, float y1, float x2, float y2)
      throws java.io.IOException {
    cs.moveTo(x1, y1);
    cs.lineTo(x2, y2);
    cs.stroke();
  }
}
