package com.subasta.domain.model;

import com.subasta.domain.enums.ProfileStatus;
import com.subasta.domain.enums.Role;
import com.subasta.domain.valueobject.EmailAddress;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

public final class UserAccount {
  private final UUID id;
  private EmailAddress email;
  private String passwordHash;
  private final Role role;
  private boolean emailVerified;
  private boolean active;
  private ProfileStatus status;
  private boolean twoFactorEnabled;
  private String twoFactorSecret;
  private String termsVersion;
  private Instant termsAcceptedAt;
  private Instant anonymizedAt;

  private UserAccount(UUID id, EmailAddress email, String passwordHash, Role role, boolean emailVerified,
      boolean active, ProfileStatus status, boolean twoFactorEnabled, String twoFactorSecret,
      String termsVersion, Instant termsAcceptedAt, Instant anonymizedAt) {
    this.id = Objects.requireNonNull(id);
    this.email = Objects.requireNonNull(email);
    this.passwordHash = Objects.requireNonNull(passwordHash);
    this.role = Objects.requireNonNull(role);
    this.emailVerified = emailVerified;
    this.active = active;
    this.status = Objects.requireNonNull(status);
    this.twoFactorEnabled = twoFactorEnabled;
    this.twoFactorSecret = twoFactorSecret;
    this.termsVersion = termsVersion;
    this.termsAcceptedAt = termsAcceptedAt;
    this.anonymizedAt = anonymizedAt;
  }

  public static UserAccount staff(UUID id, EmailAddress email, Role role, String passwordHash, Instant now) {
    if (!Role.internalRoles().contains(role) || role == Role.ADMINISTRADOR) {
      throw new IllegalArgumentException("El rol solicitado no es un rol interno permitido");
    }
    return new UserAccount(id, email, passwordHash, role, true, true, ProfileStatus.ACTIVO,
        false, null, null, null, null);
  }

  public static UserAccount registered(UUID id, EmailAddress email, String passwordHash, Role role) {
    if (role != Role.COMPRADOR && role != Role.VENDEDOR) {
      throw new IllegalArgumentException("El onboarding solo admite comprador o vendedor");
    }
    return new UserAccount(id, email, passwordHash, role, true, false, ProfileStatus.ENVIADO,
        false, null, null, null, null);
  }

  public static UserAccount restore(UUID id, EmailAddress email, String passwordHash, Role role,
      boolean emailVerified, boolean active, ProfileStatus status, boolean twoFactorEnabled,
      String twoFactorSecret, String termsVersion, Instant termsAcceptedAt, Instant anonymizedAt) {
    return new UserAccount(id, email, passwordHash, role, emailVerified, active, status,
        twoFactorEnabled, twoFactorSecret, termsVersion, termsAcceptedAt, anonymizedAt);
  }

  public void suspend() {
    ensureNotAnonymized();
    if(!active || status==ProfileStatus.SUSPENDIDO) throw new IllegalStateException("Solo una cuenta activa puede suspenderse");
    active=false; status=ProfileStatus.SUSPENDIDO;
  }

  public void activate() {
    ensureNotAnonymized();
    if(active || status==ProfileStatus.ACTIVO) throw new IllegalStateException("La cuenta ya está activa");
    if(status!=ProfileStatus.SUSPENDIDO&&status!=ProfileStatus.ENVIADO&&status!=ProfileStatus.VERIFICADO&&status!=ProfileStatus.APROBADO)
      throw new IllegalStateException("La cuenta no admite activación en su estado actual");
    active=true; status=ProfileStatus.ACTIVO;
  }

  public void anonymize(Instant now) {
    if (anonymizedAt != null) return;
    active = false;
    emailVerified = false;
    twoFactorEnabled = false;
    twoFactorSecret = null;
    passwordHash = "!ANONIMIZADO!";
    termsVersion = null;
    termsAcceptedAt = null;
    anonymizedAt = Objects.requireNonNull(now);
    email = new EmailAddress("anon+" + id + "@anonimizado.invalid");
    status = ProfileStatus.ANONIMIZADO;
  }

  public void acceptTerms(String version, Instant acceptedAt) {
    ensureNotAnonymized();
    if (version == null || version.isBlank()) throw new IllegalArgumentException("La versión de términos es obligatoria");
    termsVersion = version;
    termsAcceptedAt = Objects.requireNonNull(acceptedAt);
  }

  public void changePassword(String passwordHash) {
    ensureNotAnonymized();
    if (passwordHash == null || passwordHash.isBlank()) throw new IllegalArgumentException("La contraseña cifrada es obligatoria");
    this.passwordHash = passwordHash;
  }

  public void configureTwoFactor(boolean enabled, String secret) {
    ensureNotAnonymized();
    if (enabled && (secret == null || secret.isBlank())) throw new IllegalArgumentException("El secreto de doble factor es obligatorio");
    twoFactorEnabled = enabled;
    twoFactorSecret = enabled ? secret : null;
  }

  public void markEmailVerified() {
    ensureNotAnonymized();
    emailVerified = true;
  }

  private void ensureNotAnonymized() {
    if (anonymizedAt != null) throw new IllegalStateException("La cuenta está anonimizada");
  }

  public UUID id() { return id; }
  public EmailAddress email() { return email; }
  public String passwordHash() { return passwordHash; }
  public Role role() { return role; }
  public boolean emailVerified() { return emailVerified; }
  public boolean active() { return active; }
  public ProfileStatus status() { return status; }
  public boolean twoFactorEnabled() { return twoFactorEnabled; }
  public String twoFactorSecret() { return twoFactorSecret; }
  public String termsVersion() { return termsVersion; }
  public Instant termsAcceptedAt() { return termsAcceptedAt; }
  public boolean anonymized() { return anonymizedAt != null; }
  public Instant anonymizedAt() { return anonymizedAt; }
}
