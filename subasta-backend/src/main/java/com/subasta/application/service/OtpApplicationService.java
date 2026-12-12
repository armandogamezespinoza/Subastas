package com.subasta.application.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.subasta.domain.valueobject.EmailAddress;
import com.subasta.infrastructure.adapter.in.rest.ApiException;
import com.subasta.infrastructure.adapter.out.persistence.entity.OtpChallengeEntity;
import com.subasta.infrastructure.adapter.out.persistence.entity.OutboxEventEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.OtpChallengeJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.OutboxEventJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.UserJpaRepository;
import com.subasta.infrastructure.config.JwtTokenService;
import com.subasta.infrastructure.config.OtpCodeCipher;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OtpApplicationService {
  private final UserJpaRepository users;
  private final OtpChallengeJpaRepository challenges;
  private final OutboxEventJpaRepository outbox;
  private final JwtTokenService tokens;
  private final OtpCodeCipher cipher;
  private final ObjectMapper mapper;
  private final SecureRandom random;
  private final Clock clock;

  @Autowired
  public OtpApplicationService(UserJpaRepository users, OtpChallengeJpaRepository challenges,
      OutboxEventJpaRepository outbox, JwtTokenService tokens, OtpCodeCipher cipher, ObjectMapper mapper) {
    this.users = users; this.challenges = challenges; this.outbox = outbox; this.tokens = tokens; this.cipher = cipher;
    this.mapper = mapper; this.random = new SecureRandom(); this.clock = Clock.systemUTC();
  }
  OtpApplicationService(UserJpaRepository users, OtpChallengeJpaRepository challenges,
      OutboxEventJpaRepository outbox, JwtTokenService tokens, OtpCodeCipher cipher,
      ObjectMapper mapper, SecureRandom random, Clock clock) {
    this.users = users; this.challenges = challenges; this.outbox = outbox; this.tokens = tokens;
    this.cipher = cipher; this.mapper = mapper; this.random = random; this.clock = clock;
  }

  @Transactional(noRollbackFor = ApiException.class)
  public void send(String rawEmail, String purpose) {
    String email = new EmailAddress(rawEmail).value();
    if (!purpose.equals("REGISTRO") && !purpose.equals("RECUPERACION")) {
      throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "PROPOSITO_INVALIDO", "El propósito del código no es válido");
    }
    var account = users.findByEmailIgnoreCase(email);
    if (purpose.equals("REGISTRO") && account.isPresent()) {
      throw new ApiException(HttpStatus.CONFLICT, "CORREO_REGISTRADO", "El correo electrónico ya se encuentra registrado en la plataforma");
    }
    if (purpose.equals("RECUPERACION") && (account.isEmpty() || account.get().getAnonymizedAt() != null)) {
      throw new ApiException(HttpStatus.NOT_FOUND, "CUENTA_NO_DISPONIBLE", "No existe una cuenta recuperable asociada al correo electrónico");
    }
    Instant now = clock.instant();
    challenges.findFirstByEmailAndPurposeOrderByCreatedAtDesc(email, purpose).ifPresent(previous -> {
      if (previous.getLastSentAt().plusSeconds(60).isAfter(now)) {
        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_EN_ESPERA", "Espera 60 segundos antes de solicitar otro código");
      }
    });
    String code = "%06d".formatted(random.nextInt(1_000_000));
    challenges.save(new OtpChallengeEntity(email, purpose, sha256(code), now));
    try {
      String payload = mapper.writeValueAsString(Map.of("to", email, "encryptedCode", cipher.encrypt(code), "purpose", purpose));
      outbox.save(new OutboxEventEntity("OTP_REQUESTED", payload, now));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("No fue posible registrar el correo en la outbox", e);
    }
  }

  @Transactional(noRollbackFor = ApiException.class)
  public String verify(String rawEmail, String code) {
    String email = new EmailAddress(rawEmail).value();
    if (code == null || !code.matches("[0-9]{6}")) {
      throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "OTP_INVALIDO", "El código debe contener seis dígitos");
    }
    OtpChallengeEntity challenge = challenges.findFirstByEmailOrderByCreatedAtDesc(email)
        .orElseThrow(() -> new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "OTP_INVALIDO", "El código no es válido o ha expirado"));
    Instant now = clock.instant();
    if (challenge.getConsumedAt() != null || !challenge.getExpiresAt().isAfter(now) || challenge.getFailedAttempts() >= 3) {
      throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "OTP_INVALIDO", "El código no es válido o ha expirado");
    }
    if (!MessageDigest.isEqual(challenge.getCodeHash().getBytes(StandardCharsets.US_ASCII), sha256(code).getBytes(StandardCharsets.US_ASCII))) {
      challenge.recordFailure();
      throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "OTP_INVALIDO", "El código no es válido o ha expirado");
    }
    challenge.consume();
    return tokens.issue(email, JwtTokenService.EMAIL_VERIFIED, java.util.List.of(), 600);
  }

  private static String sha256(String value) {
    try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
    catch (NoSuchAlgorithmException e) { throw new IllegalStateException("SHA-256 no está disponible", e); }
  }
}
