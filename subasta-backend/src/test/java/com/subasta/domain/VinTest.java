package com.subasta.domain;

import com.subasta.domain.valueobject.Vin;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class VinTest {
  @Test void normalizesValidSeventeenCharacterVin() { assertEquals("1HGCM82633A004352", new Vin("1hgcm82633a004352").value()); }
  @Test void excludesAmbiguousLettersAndWrongLength() {
    assertThrows(IllegalArgumentException.class, () -> new Vin("1HGCM82633A00435I"));
    assertThrows(IllegalArgumentException.class, () -> new Vin("SHORT"));
  }
}
