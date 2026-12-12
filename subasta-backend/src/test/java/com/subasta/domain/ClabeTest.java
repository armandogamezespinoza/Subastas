package com.subasta.domain;

import com.subasta.domain.valueobject.Clabe;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ClabeTest {
  @Test void acceptsClabeWithValidVerifierDigit() { assertEquals(18, new Clabe("032180000118359719").value().length()); }
  @Test void rejectsWrongLengthAndChecksum() {
    assertThrows(IllegalArgumentException.class, () -> new Clabe("123"));
    assertThrows(IllegalArgumentException.class, () -> new Clabe("032180000118359710"));
  }
}
