package com.subasta.infrastructure.adapter.out.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "otp_challenges")
public class OtpChallengeEntity {
  @Id private UUID id;
  @Column(nullable = false, length = 320) private String email;
  @Column(nullable = false, length = 24) private String purpose;
  @Column(name = "code_hash", nullable = false, length = 128) private String codeHash;
  @Column(name = "expires_at", nullable = false) private Instant expiresAt;
  @Column(name = "last_sent_at", nullable = false) private Instant lastSentAt;
  @Column(name = "failed_attempts", nullable = false) private int failedAttempts;
  @Column(name = "consumed_at") private Instant consumedAt;
  @Column(name = "created_at", nullable = false) private Instant createdAt;
  protected OtpChallengeEntity() {}
  public OtpChallengeEntity(String email, String purpose, String codeHash, Instant now) {
    this.id = UUID.randomUUID(); this.email = email; this.purpose = purpose; this.codeHash = codeHash;
    this.createdAt = now; this.lastSentAt = now; this.expiresAt = now.plusSeconds(600); this.failedAttempts = 0;
  }
  public String getEmail() { return email; }
  public String getPurpose() { return purpose; }
  public String getCodeHash() { return codeHash; }
  public Instant getExpiresAt() { return expiresAt; }
  public Instant getLastSentAt() { return lastSentAt; }
  public int getFailedAttempts() { return failedAttempts; }
  public Instant getConsumedAt() { return consumedAt; }
  public Instant getCreatedAt() { return createdAt; }
  public void recordFailure() { failedAttempts++; if (failedAttempts >= 3) consumedAt = Instant.now(); }
  public void consume() { consumedAt = Instant.now(); }
}
