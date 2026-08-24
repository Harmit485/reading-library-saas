package com.libraryapp.platform.common;

import java.nio.charset.Charset;
import java.nio.charset.CharsetEncoder;

/**
 * The base-14 PDF fonts (Helvetica etc., used by {@code IdCardPdfService}/{@code
 * ReceiptPdfService}) only support {@code WinAnsiEncoding} — PDFBox's {@code showText} throws
 * {@link IllegalArgumentException} for any character outside it. Free-text fields (member names,
 * billing addresses) commonly aren't WinAnsi-safe, so text bound for those fonts must be sanitized
 * first rather than left to crash at render time.
 */
public final class PdfTextSanitizer {

  private static final Charset WIN_ANSI = Charset.forName("windows-1252");

  private PdfTextSanitizer() {}

  /** Replaces any character the WinAnsi-encoded base-14 fonts can't render with {@code '?'}. */
  public static String sanitize(String s) {
    if (s == null) {
      return "";
    }
    CharsetEncoder encoder = WIN_ANSI.newEncoder();
    StringBuilder out = new StringBuilder(s.length());
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      out.append(encoder.canEncode(c) ? c : '?');
    }
    return out.toString();
  }
}
