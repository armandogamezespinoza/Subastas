package com.subasta.infrastructure.config;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class JwtTokenService {
  public static final String ACCESS_TOKEN = "ACCESS_TOKEN";
  public static final String EMAIL_VERIFIED = "EMAIL_VERIFIED";
  private final SecretKey signingKey;

  public JwtTokenService(@Value("${app.security.jwt-secret:}") String secret) {
    if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 64) {
      throw new IllegalStateException("JWT_SECRET debe contener al menos 64 bytes para HS512");
    }
    this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  public String issue(String subject, String type, List<String> roles, long lifetimeSeconds) {
    Instant now = Instant.now();
    return Jwts.builder().id(UUID.randomUUID().toString()).subject(subject).claim("type", type).claim("roles", roles)
        .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(lifetimeSeconds)))
        .signWith(signingKey, Jwts.SIG.HS512).compact();
  }

  public Claims parse(String token) {
    return Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
  }
}
