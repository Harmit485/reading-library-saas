package com.libraryapp.billing.internal;

import com.libraryapp.platform.common.ApiException;
import com.libraryapp.platform.common.PdfTextSanitizer;
import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Service;

/** Renders a payment receipt PDF with the tenant's billing identity. */
@Service
public class ReceiptPdfService {

  private static final float W = 400f;
  private static final float H = 300f;

  public byte[] build(Payment payment, BillingProfile profile, String memberName) {
    try (PDDocument doc = new PDDocument()) {
      PDPage page = new PDPage(new PDRectangle(W, H));
      doc.addPage(page);
      PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
      PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

      try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
        float y = H - 28;
        text(cs, bold, 14, 24, y, profile != null ? profile.getLegalName() : "Reading Library");
        y -= 16;
        if (profile != null && profile.getGstin() != null) {
          text(cs, regular, 8, 24, y, "GSTIN: " + profile.getGstin());
          y -= 12;
        }
        if (profile != null && profile.getAddress() != null) {
          text(cs, regular, 8, 24, y, profile.getAddress());
          y -= 12;
        }
        line(cs, 24, y - 4, W - 24, y - 4);
        y -= 26;

        text(
            cs,
            bold,
            11,
            24,
            y,
            payment.getType().equals(Payment.REFUND) ? "REFUND RECEIPT" : "PAYMENT RECEIPT");
        text(cs, regular, 10, W - 150, y, "No: " + payment.getReceiptNumber());
        y -= 22;
        row(cs, bold, regular, y, "Date", payment.getRecordedFor());
        y -= 18;
        row(cs, bold, regular, y, "Received from", memberName);
        y -= 18;
        row(
            cs,
            bold,
            regular,
            y,
            "Mode",
            payment.getMode()
                + (payment.getReference() != null ? " (" + payment.getReference() + ")" : ""));
        y -= 18;
        if (payment.getCollectedBy() != null) {
          row(cs, bold, regular, y, "Collected by", payment.getCollectedBy());
          y -= 18;
        }
        line(cs, 24, y - 4, W - 24, y - 4);
        y -= 26;
        text(cs, bold, 16, 24, y, "Amount");
        text(cs, bold, 16, W - 150, y, "INR " + payment.getAmount().toPlainString());
      }

      ByteArrayOutputStream out = new ByteArrayOutputStream();
      doc.save(out);
      return out.toByteArray();
    } catch (Exception e) {
      throw ApiException.internal("Failed to build receipt PDF", e);
    }
  }

  private void row(
      PDPageContentStream cs,
      PDType1Font bold,
      PDType1Font regular,
      float y,
      String label,
      String value)
      throws java.io.IOException {
    text(cs, regular, 10, 24, y, label);
    text(cs, bold, 10, 150, y, value == null ? "" : value);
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
