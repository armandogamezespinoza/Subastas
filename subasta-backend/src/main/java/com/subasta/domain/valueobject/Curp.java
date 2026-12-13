package com.subasta.domain.valueobject;

import java.util.Locale;

public record Curp(String value) {
  public Curp {
    if (value == null) throw new IllegalArgumentException("La CURP es obligatoria");
    value = value.trim().toUpperCase(Locale.ROOT);
    if (!value.matches("[A-Z][AEIOUX][A-Z]{2}[0-9]{6}[HM][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9][0-9]"))
      throw new IllegalArgumentException("La CURP no tiene una estructura válida");
    if (!hasValidCheckDigit(value)) throw new IllegalArgumentException("El dígito verificador de la CURP no es válido");
  }

  // RENAPO does not publish this formula; this is the widely used mod-10 check
  // digit, verified against issued CURP examples (including BEBE900101HDFXXX07).
  private static boolean hasValidCheckDigit(String curp) {
    int sum = 0;
    for (int i = 0; i < 17; i++) {
      char character = curp.charAt(i);
      int value = Character.isDigit(character) ? character - '0'
          : character <= 'N' ? character - 'A' + 10 : character - 'A' + 11;
      sum += value * (18 - i);
    }
    return curp.charAt(17) - '0' == (10 - sum % 10) % 10;
  }
}
