package com.subasta.domain.valueobject;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;

public record Sha256Hash(String value) {
  public Sha256Hash {
    if (value == null) throw new IllegalArgumentException("El hash SHA-256 es obligatorio");
    value = value.trim().toLowerCase(Locale.ROOT);
    if (!value.matches("[a-f0-9]{64}")) throw new IllegalArgumentException("El hash debe tener formato SHA-256 hexadecimal");
  }
  public static Sha256Hash of(byte[] content) {
    try { return new Sha256Hash(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content))); }
    catch (NoSuchAlgorithmException e) { throw new IllegalStateException("SHA-256 no está disponible", e); }
  }
}
