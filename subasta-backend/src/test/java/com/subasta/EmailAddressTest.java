package com.subasta;

import com.subasta.domain.valueobject.EmailAddress;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class EmailAddressTest {
  @Test void canonicalizesEmailCaseAndSurroundingSpace() {
    assertEquals("persona@example.com", new EmailAddress(" Persona@Example.com ").value());
  }
  @Test void rejectsMalformedEmail() {
    assertThrows(IllegalArgumentException.class, () -> new EmailAddress("not-an-email"));
  }
}
