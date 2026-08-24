package com.libraryapp.platform.crypto;

import com.libraryapp.platform.common.ApiException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Field-level encryption for sensitive values (Aadhaar full numbers). AES-256-GCM with a random
 * 96-bit IV per value; the stored form is {@code base64(iv || ciphertext+tag)} so each ciphertext
 * is self-contained.
 *
 * <p>The key comes from {@code AADHAAR_ENC_KEY} (base64, 32 bytes — generate with {@code openssl
 * rand -base64 32}). If the key is absent or not valid base64 the cipher reports {@link
 * #isEnabled()} == false and callers must fall back to masked-only storage — the platform never
 * silently stores plaintext.
 */
@Component
public class FieldCipher {

  private static final Logger log = LoggerFactory.getLogger(FieldCipher.class);
  private static final int IV_BYTES = 12;
  private static final int TAG_BITS = 128;

  private final SecretKeySpec key;
  private final SecureRandom random = new SecureRandom();

  public FieldCipher(@Value("${app.field-encryption.key:}") String base64Key) {
    this.key = parseKey(base64Key);
  }

  private static SecretKeySpec parseKey(String base64Key) {
    if (base64Key == null || base64Key.isBlank()) {
      return null;
    }
    try {
      byte[] bytes = Base64.getDecoder().decode(base64Key.trim());
      if (bytes.length < 16) {
        log.warn(
            "Field-encryption key too short ({} bytes) — field encryption disabled", bytes.length);
        return null;
      }
      return new SecretKeySpec(bytes, "AES");
    } catch (IllegalArgumentException notBase64) {
      log.warn("Field-encryption key is not valid base64 — field encryption disabled");
      return null;
    }
  }

  /** Whether a usable key is configured. */
  public boolean isEnabled() {
    return key != null;
  }

  /** Encrypt a value. Throws if the cipher is not enabled — check first. */
  public String encrypt(String plaintext) {
    requireEnabled();
    try {
      byte[] iv = new byte[IV_BYTES];
      random.nextBytes(iv);
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
      byte[] ciphertext =
          cipher.doFinal(plaintext.getBytes(java.nio.charset.StandardCharsets.UTF_8));
      byte[] out = new byte[iv.length + ciphertext.length];
      System.arraycopy(iv, 0, out, 0, iv.length);
      System.arraycopy(ciphertext, 0, out, iv.length, ciphertext.length);
      return Base64.getEncoder().encodeToString(out);
    } catch (java.security.GeneralSecurityException e) {
      throw ApiException.internal("Field encryption failed", e);
    }
  }

  /** Decrypt a value produced by {@link #encrypt}. */
  public String decrypt(String encoded) {
    requireEnabled();
    try {
      byte[] in = Base64.getDecoder().decode(encoded);
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, in, 0, IV_BYTES));
      byte[] plaintext = cipher.doFinal(in, IV_BYTES, in.length - IV_BYTES);
      return new String(plaintext, java.nio.charset.StandardCharsets.UTF_8);
    } catch (java.security.GeneralSecurityException e) {
      throw ApiException.internal("Field decryption failed (wrong key or corrupt data)", e);
    }
  }

  private void requireEnabled() {
    if (key == null) {
      throw ApiException.internal("Field encryption is not configured (AADHAAR_ENC_KEY)");
    }
  }
}
