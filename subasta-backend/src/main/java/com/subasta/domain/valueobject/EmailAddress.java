package com.subasta.domain.valueobject;

import java.util.Locale;
import java.util.regex.Pattern;

public record EmailAddress(String value) {
  private static final Pattern BASIC_EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

  public EmailAddress {
    if (value == null || !BASIC_EMAIL.matcher(value.trim()).matches()) {
      throw new IllegalArgumentException("El correo electrónico no tiene un formato válido");
    }
    value = value.trim().toLowerCase(Locale.ROOT);
    if (value.length() > 320) throw new IllegalArgumentException("El correo electrónico excede 320 caracteres");
  }
}
