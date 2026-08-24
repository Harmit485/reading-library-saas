package com.libraryapp.membership.internal;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.libraryapp.platform.common.ApiException;
import java.io.ByteArrayOutputStream;
import org.springframework.stereotype.Service;

/**
 * Generates QR PNGs (member ID card, check-in). Encodes the membership ID; a scanner at reception
 * resolves the member from it.
 */
@Service
public class QrService {

  public byte[] pngFor(String text) {
    try {
      BitMatrix matrix = new QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 240, 240);
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      MatrixToImageWriter.writeToStream(matrix, "PNG", out);
      return out.toByteArray();
    } catch (Exception e) {
      throw ApiException.internal("Failed to generate QR code", e);
    }
  }
}
