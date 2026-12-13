package com.subasta.domain;

import com.subasta.domain.valueobject.Curp;
import com.subasta.domain.valueobject.Rfc;
import com.subasta.domain.valueobject.Sha256Hash;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TaxIdValueObjectsTest {
  @Test void normalizesRfcAndCurp() {
    assertEquals("GODE561231GR8", new Rfc("gode561231gr8").value());
    assertEquals("GODE561231MDFRRN00", new Curp("gode561231mdfrrn00").value());
  }

  @Test void rejectsRfcWithInvalidCheckDigit() {
    assertThrows(IllegalArgumentException.class, () -> new Rfc("GODE561231GR9"));
  }

  @Test void validatesCurpCheckDigit() {
    assertEquals("BEBE900101HDFXXX07", new Curp("BEBE900101HDFXXX07").value());
    assertThrows(IllegalArgumentException.class, () -> new Curp("BEBE900101HDFXXX08"));
  }
  @Test void rejectsMalformedFiscalIdentifiersAndHashes() {
    assertThrows(IllegalArgumentException.class, () -> new Rfc("bad"));
    assertThrows(IllegalArgumentException.class, () -> new Curp("short"));
    assertThrows(IllegalArgumentException.class, () -> new Sha256Hash("abc"));
  }
  @Test void hashesDocumentBytesAsSha256() {
    assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        Sha256Hash.of("abc".getBytes(StandardCharsets.UTF_8)).value());
  }
}
