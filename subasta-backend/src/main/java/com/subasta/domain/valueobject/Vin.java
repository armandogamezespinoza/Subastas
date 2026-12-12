package com.subasta.domain.valueobject;

import java.util.Locale;

public record Vin(String value) {
  public Vin {
    if (value == null) throw new IllegalArgumentException("El VIN es obligatorio");
    value = value.trim().toUpperCase(Locale.ROOT);
    if (!value.matches("[A-HJ-NPR-Z0-9]{17}")) throw new IllegalArgumentException("El VIN debe contener 17 caracteres válidos sin I, O ni Q");
  }
}
