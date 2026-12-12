package com.subasta.domain.port.out;

public interface TwoFactorCodeVerifierPort {
  boolean verify(String base32Secret, String code);
}
