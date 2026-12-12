package com.subasta.infrastructure.adapter.out.security;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TotpVerifierTest {
  @Test void validatesRfc6238Sha1SixDigitCode() {
    var verifier = new TotpVerifier(Clock.fixed(Instant.ofEpochSecond(59), ZoneOffset.UTC));
    assertTrue(verifier.verify("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "287082"));
    assertFalse(verifier.verify("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "000000"));
  }
  @Test void rejectsMalformedSecretsAndCodes() {
    var verifier = new TotpVerifier(Clock.fixed(Instant.ofEpochSecond(59), ZoneOffset.UTC));
    assertFalse(verifier.verify("invalid0secret", "287082"));
    assertFalse(verifier.verify("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "12"));
  }
}
