package com.subasta.domain.valueobject;

public record Clabe(String value) {
  public Clabe {
    if (value == null || !value.matches("[0-9]{18}")) throw new IllegalArgumentException("La CLABE debe contener 18 dígitos");
    int sum = 0;
    int[] weights = {3, 7, 1};
    for (int i = 0; i < 17; i++) sum += ((value.charAt(i) - '0') * weights[i % weights.length]) % 10;
    int checkDigit = (10 - (sum % 10)) % 10;
    if (checkDigit != value.charAt(17) - '0') throw new IllegalArgumentException("El dígito verificador de la CLABE no es válido");
  }
}
