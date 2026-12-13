package com.subasta.domain.valueobject;

import java.util.Locale;

public record Rfc(String value) {
  public Rfc {
    if (value == null) throw new IllegalArgumentException("El RFC es obligatorio");
    value = value.trim().toUpperCase(Locale.ROOT);
    if (!value.matches("[A-Z&Ñ]{3,4}[0-9]{6}[A-Z0-9]{3}")) throw new IllegalArgumentException("El RFC no tiene una estructura válida");
    if (!hasValidCheckDigit(value)) throw new IllegalArgumentException("El dígito verificador del RFC no es válido");
  }

  private static boolean hasValidCheckDigit(String rfc) {
    String alphabet = "0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ Ñ";
    int sum = 0;
    for (int i = 0; i < rfc.length() - 1; i++) {
      int value = alphabet.indexOf(rfc.charAt(i));
      if (value < 0) return false;
      sum += value * (rfc.length() - i);
    }
    int remainder = sum % 11;
    char expected = remainder == 0 ? '0' : remainder == 1 ? 'A' : Character.forDigit(11 - remainder, 10);
    return rfc.charAt(rfc.length() - 1) == expected;
  }
}
