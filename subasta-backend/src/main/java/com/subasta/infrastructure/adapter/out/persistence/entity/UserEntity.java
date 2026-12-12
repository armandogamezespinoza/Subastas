package com.subasta.infrastructure.adapter.out.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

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
  @Column(name = "created_at", nullable = false) private Instant createdAt;
  protected UserEntity() {}
  public UserEntity(String email, String passwordHash, String role, Instant now) {
    this.id = UUID.randomUUID(); this.email = email; this.passwordHash = passwordHash; this.role = role;
    this.emailVerificado = false; this.activo = false; this.estatusPerfil = "ENVIADO"; this.createdAt = now;
  }
  public UUID getId() { return id; }
  public String getEmail() { return email; }
  public Instant getAnonymizedAt() { return anonymizedAt; }
}
