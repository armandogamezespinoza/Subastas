package com.subasta.domain.valueobject;

import java.util.Locale;

public record Curp(String value) {
  public Curp {
    if (value == null) throw new IllegalArgumentException("La CURP es obligatoria");
    value = value.trim().toUpperCase(Locale.ROOT);
    if (!value.matches("[A-Z][AEIOUX][A-Z]{2}[0-9]{6}[HM][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9][0-9]"))
      throw new IllegalArgumentException("La CURP no tiene una estructura válida");
  }
}
