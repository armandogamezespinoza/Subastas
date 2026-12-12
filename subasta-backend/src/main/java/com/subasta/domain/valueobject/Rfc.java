package com.subasta.domain.valueobject;

import java.util.Locale;

public record Rfc(String value) {
  public Rfc {
    if (value == null) throw new IllegalArgumentException("El RFC es obligatorio");
    value = value.trim().toUpperCase(Locale.ROOT);
    if (!value.matches("[A-Z&Ñ]{3,4}[0-9]{6}[A-Z0-9]{3}")) throw new IllegalArgumentException("El RFC no tiene una estructura válida");
  }
}
