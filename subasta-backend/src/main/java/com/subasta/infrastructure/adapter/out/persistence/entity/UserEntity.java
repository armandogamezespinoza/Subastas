package com.subasta.infrastructure.adapter.out.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import com.subasta.domain.enums.ProfileStatus;
import com.subasta.domain.enums.Role;
import com.subasta.domain.model.UserAccount;
import com.subasta.domain.valueobject.EmailAddress;
import com.subasta.infrastructure.config.OtpCodeCipher;
import jakarta.persistence.Version;

@Entity
@Table(name = "users")
public class UserEntity {
  @Id private UUID id;
  @Column(nullable = false, unique = true, length = 320) private String email;
  @Column(name = "password_hash", nullable = false, length = 100) private String passwordHash;
  @Column(nullable = false, length = 32) private String role;
  @Column(name = "email_verificado", nullable = false) private boolean emailVerificado;
  @Column(nullable = false) private boolean activo;
  @Column(name = "estatus_perfil", nullable = false, length = 40) private String estatusPerfil;
  @Column(name = "anonymized_at") private Instant anonymizedAt;
  @Column(name = "two_factor_enabled", nullable = false) private boolean twoFactorEnabled;
  @Column(name = "two_factor_secret", length = 128) private String twoFactorSecret;
  @Column(name = "terms_version", length = 32) private String termsVersion;
  @Column(name = "terms_accepted_at") private Instant termsAcceptedAt;
  @Version @Column(nullable = false) private long version;
  @Column(name = "created_at", nullable = false) private Instant createdAt;
  protected UserEntity() {}
  public UserEntity(String email, String passwordHash, String role, Instant now) {
    this.id = UUID.randomUUID(); this.email = email; this.passwordHash = passwordHash; this.role = role;
    this.emailVerificado = false; this.activo = false; this.estatusPerfil = "ENVIADO"; this.createdAt = now;
  }
  public static UserEntity fromDomain(UserAccount account, Instant now, OtpCodeCipher cipher) {
    UserEntity entity = new UserEntity();
    entity.id = account.id(); entity.email = account.email().value(); entity.passwordHash = account.passwordHash();
    entity.role = account.role().name(); entity.emailVerificado = account.emailVerified(); entity.activo = account.active();
    entity.estatusPerfil = account.status().name(); entity.anonymizedAt = account.anonymizedAt();
    entity.twoFactorEnabled = account.twoFactorEnabled(); entity.twoFactorSecret = account.twoFactorEnabled() ? cipher.encrypt(account.twoFactorSecret()) : null;
    entity.termsVersion = account.termsVersion(); entity.termsAcceptedAt = account.termsAcceptedAt();
    entity.createdAt = now; return entity;
  }
  public void updateFromDomain(UserAccount account, OtpCodeCipher cipher) {
    this.email = account.email().value(); this.passwordHash = account.passwordHash(); this.emailVerificado = account.emailVerified();
    this.activo = account.active(); this.estatusPerfil = account.status().name(); this.anonymizedAt = account.anonymizedAt();
    this.twoFactorEnabled = account.twoFactorEnabled(); this.twoFactorSecret = account.twoFactorEnabled() ? cipher.encrypt(account.twoFactorSecret()) : null;
    this.termsVersion = account.termsVersion(); this.termsAcceptedAt = account.termsAcceptedAt();
  }
  public UserAccount toDomain(OtpCodeCipher cipher) {
    return UserAccount.restore(id, new EmailAddress(email), passwordHash, Role.valueOf(role), emailVerificado,
        activo, ProfileStatus.valueOf(estatusPerfil), twoFactorEnabled, twoFactorEnabled ? cipher.decrypt(twoFactorSecret) : null, termsVersion,
        termsAcceptedAt, anonymizedAt);
  }
  public UUID getId() { return id; }
  public String getEmail() { return email; }
  public String getRole() { return role; }
  public boolean isActive() { return activo; }
  public boolean isEmailVerified() { return emailVerificado; }
  public String getProfileStatus() { return estatusPerfil; }
  public Instant getAnonymizedAt() { return anonymizedAt; }
  public String getPasswordHash() { return passwordHash; }
  public void activateOnboarding() { this.emailVerificado=true; this.activo=true; this.estatusPerfil="ACTIVO"; }
  public void updatePassword(String encoded){this.passwordHash=encoded;}
  public boolean isTwoFactorEnabled() { return twoFactorEnabled; }
  public String getTwoFactorSecret() { return twoFactorSecret; }
}
