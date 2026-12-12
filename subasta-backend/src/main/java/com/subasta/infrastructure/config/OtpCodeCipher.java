package com.subasta.infrastructure.config;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class OtpCodeCipher {
  private final SecretKeySpec key;
  private final SecureRandom random = new SecureRandom();
  public OtpCodeCipher(@Value("${app.security.otp-encryption-key:}") String secret) {
    if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) throw new IllegalStateException("OTP_ENCRYPTION_KEY debe contener al menos 32 bytes");
    try { key = new SecretKeySpec(MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8)), "AES"); }
    catch (GeneralSecurityException e) { throw new IllegalStateException("No fue posible inicializar el cifrado OTP", e); }
  }
  public String encrypt(String value) { return crypt(value, Cipher.ENCRYPT_MODE); }
  public String decrypt(String value) { return crypt(value, Cipher.DECRYPT_MODE); }
  private String crypt(String value, int mode) {
    try {
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      if (mode == Cipher.ENCRYPT_MODE) {
        byte[] nonce = new byte[12]; random.nextBytes(nonce);
        cipher.init(mode, key, new GCMParameterSpec(128, nonce));
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(ByteBuffer.allocate(nonce.length + encrypted.length).put(nonce).put(encrypted).array());
      }
      byte[] packed = Base64.getDecoder().decode(value);
      ByteBuffer buffer = ByteBuffer.wrap(packed);
      byte[] nonce = new byte[12]; buffer.get(nonce);
      byte[] encrypted = new byte[buffer.remaining()]; buffer.get(encrypted);
      cipher.init(mode, key, new GCMParameterSpec(128, nonce));
      return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
    } catch (GeneralSecurityException | IllegalArgumentException e) { throw new IllegalStateException("No fue posible cifrar el código OTP", e); }
  }
}
