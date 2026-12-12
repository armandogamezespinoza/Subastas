package com.subasta.infrastructure.adapter.out.security;

import com.subasta.domain.port.out.TwoFactorCodeVerifierPort;
import java.nio.ByteBuffer;
import java.time.Clock;
import java.util.Arrays;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

@Component
public class TotpVerifier implements TwoFactorCodeVerifierPort {
  private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  private final Clock clock;
  public TotpVerifier() { this(Clock.systemUTC()); }
  TotpVerifier(Clock clock) { this.clock = clock; }

  @Override public boolean verify(String secret, String code) {
    if (secret == null || code == null || !code.matches("[0-9]{6}")) return false;
    byte[] key = decodeBase32(secret);
    if (key.length == 0) return false;
    long currentStep = clock.instant().getEpochSecond() / 30;
    for (long step = currentStep - 1; step <= currentStep + 1; step++) {
      if (java.security.MessageDigest.isEqual(generate(key, step).getBytes(java.nio.charset.StandardCharsets.US_ASCII),
          code.getBytes(java.nio.charset.StandardCharsets.US_ASCII))) return true;
    }
    return false;
  }

  private static String generate(byte[] key, long step) {
    try {
      Mac mac = Mac.getInstance("HmacSHA1"); mac.init(new SecretKeySpec(key, "HmacSHA1"));
      byte[] hash = mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(step).array());
      int offset = hash[hash.length - 1] & 0x0f;
      int binary = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
          | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
      return "%06d".formatted(binary % 1_000_000);
    } catch (java.security.GeneralSecurityException e) { throw new IllegalStateException("HMAC-SHA1 no está disponible", e); }
  }

  private static byte[] decodeBase32(String encoded) {
    String normalized = encoded.replace("=", "").replace(" ", "").toUpperCase(java.util.Locale.ROOT);
    byte[] result = new byte[normalized.length() * 5 / 8];
    int buffer = 0, bits = 0, index = 0;
    for (char character : normalized.toCharArray()) {
      int value = BASE32.indexOf(character);
      if (value < 0) return new byte[0];
      buffer = (buffer << 5) | value; bits += 5;
      if (bits >= 8) { bits -= 8; result[index++] = (byte) ((buffer >> bits) & 0xff); }
    }
    return index == result.length ? result : Arrays.copyOf(result, index);
  }
}
