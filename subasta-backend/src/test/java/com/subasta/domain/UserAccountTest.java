package com.subasta.domain;

import com.subasta.domain.enums.ProfileStatus;
import com.subasta.domain.enums.Role;
import com.subasta.domain.model.UserAccount;
import com.subasta.domain.valueobject.EmailAddress;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class UserAccountTest {
  @Test void staffCanOnlyBeCreatedWithAnInternalRole() {
    assertDoesNotThrow(() -> UserAccount.staff(UUID.randomUUID(), new EmailAddress("control@example.com"),
        Role.CONTROLER, "hash", Instant.now()));
    assertThrows(IllegalArgumentException.class, () -> UserAccount.staff(UUID.randomUUID(),
        new EmailAddress("buyer@example.com"), Role.COMPRADOR, "hash", Instant.now()));
  }

  @Test void suspensionDisablesAccountAndAnonymizationRemovesPersonalEmail() {
    UserAccount account = UserAccount.staff(UUID.randomUUID(), new EmailAddress("staff@example.com"),
        Role.CONTROLER, "hash", Instant.now());
    account.suspend();
    assertFalse(account.active());
    assertEquals(ProfileStatus.SUSPENDIDO, account.status());
    account.anonymize(Instant.now());
    assertTrue(account.anonymized());
    assertFalse(account.emailVerified());
    assertTrue(account.email().value().startsWith("anon+"));
  }

  @Test void termsAcceptanceMustKeepVersionAndTimestamp() {
    UserAccount account = UserAccount.staff(UUID.randomUUID(), new EmailAddress("staff@example.com"),
        Role.CONTROLER, "hash", Instant.now());
    account.acceptTerms("2026-11", Instant.parse("2026-12-12T00:00:00Z"));
    assertEquals("2026-11", account.termsVersion());
    assertEquals(Instant.parse("2026-12-12T00:00:00Z"), account.termsAcceptedAt());
  }
}
