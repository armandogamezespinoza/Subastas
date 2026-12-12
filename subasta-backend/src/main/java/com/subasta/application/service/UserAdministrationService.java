package com.subasta.application.service;

import com.subasta.domain.enums.Role;
import com.subasta.domain.model.UserAccount;
import com.subasta.domain.port.in.UserAdministrationUseCase;
import com.subasta.domain.port.out.TwoFactorCodeVerifierPort;
import com.subasta.domain.port.out.UserAccountRepositoryPort;
import com.subasta.domain.valueobject.EmailAddress;
import com.subasta.infrastructure.adapter.in.rest.ApiException;
import com.subasta.infrastructure.adapter.out.persistence.entity.UserStatusAuditEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.UserStatusAuditJpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserAdministrationService implements UserAdministrationUseCase {
  private final UserAccountRepositoryPort accounts;
  private final PasswordEncoder passwords;
  private final TwoFactorCodeVerifierPort twoFactor;
  private final UserStatusAuditJpaRepository audit;

  public UserAdministrationService(UserAccountRepositoryPort accounts, PasswordEncoder passwords,
      TwoFactorCodeVerifierPort twoFactor, UserStatusAuditJpaRepository audit) {
    this.accounts=accounts; this.passwords=passwords; this.twoFactor=twoFactor; this.audit=audit;
  }

  @Override @Transactional(readOnly = true)
  public UserAccount getCurrent(String email) { return findByEmail(email); }

  @Override @Transactional
  public UserAccount updateSecurity(String email, String currentPassword, String newPassword,
      Boolean twoFactorEnabled, String twoFactorSecret, String twoFactorCode) {
    UserAccount account = findByEmail(email);
    if (account.anonymized()) throw conflict("La cuenta está anonimizada");
    if (currentPassword == null || !passwords.matches(currentPassword, account.passwordHash())) {
      throw new ApiException(HttpStatus.FORBIDDEN, "CREDENCIALES_INVALIDAS", "La contraseña actual no es válida");
    }
    if (newPassword != null && !newPassword.isBlank()) {
      if (newPassword.length() < 12) throw validation("La nueva contraseña debe tener al menos 12 caracteres");
      account.changePassword(passwords.encode(newPassword));
    }
    if (twoFactorEnabled != null) {
      if (twoFactorEnabled) {
        if (!twoFactor.verify(twoFactorSecret, twoFactorCode)) throw validation("El código de doble factor no es válido");
        account.configureTwoFactor(true, twoFactorSecret);
      } else if (account.twoFactorEnabled()) {
        if (!twoFactor.verify(account.twoFactorSecret(), twoFactorCode)) throw validation("El código de doble factor no es válido");
        account.configureTwoFactor(false, null);
      }
    }
    return accounts.save(account);
  }

  @Override @Transactional
  public UserAccount acceptTerms(String email, String version) {
    UserAccount account = findByEmail(email);
    account.acceptTerms(version, Instant.now());
    return accounts.save(account);
  }

  @Override @Transactional(readOnly = true)
  public List<UserAccount> listUsers() { return accounts.findAll(); }

  @Override @Transactional
  public UserAccount createStaff(String email, String password, Role role) {
    EmailAddress address = new EmailAddress(email);
    if (accounts.findByEmail(address.value()).isPresent()) throw new ApiException(HttpStatus.CONFLICT, "CORREO_REGISTRADO", "El correo electrónico ya se encuentra registrado");
    if (password == null || password.length() < 12) throw validation("La contraseña debe tener al menos 12 caracteres");
    try {
      UserAccount staff = UserAccount.staff(UUID.randomUUID(), address, role, passwords.encode(password), Instant.now());
      return accounts.save(staff);
    } catch (IllegalArgumentException invalidRole) {
      throw validation(invalidRole.getMessage());
    }
  }

  @Override @Transactional
  public UserAccount updateStatus(String actorEmail, UUID userId, String action, String reason) {
    UserAccount account = accounts.findById(userId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USUARIO_NO_ENCONTRADO", "No se encontró el usuario solicitado"));
    if (reason == null || reason.isBlank()) throw validation("El motivo del cambio es obligatorio");
    try {
      switch (action) {
        case "ACTIVAR" -> {
          if (account.role() == Role.COMPRADOR || account.role() == Role.VENDEDOR)
            throw new ApiException(HttpStatus.CONFLICT, "ACTIVACION_KYC_RESTRINGIDA", "La activación de perfiles KYC requiere conciliación del depósito");
          account.activate();
        }
        case "SUSPENDER" -> account.suspend();
        case "ANONIMIZAR" -> account.anonymize(Instant.now());
        default -> throw validation("La acción debe ser ACTIVAR, SUSPENDER o ANONIMIZAR");
      }
      UserAccount saved = accounts.save(account);
      audit.save(new UserStatusAuditEntity(saved.id(), actorEmail, action, reason));
      return saved;
    } catch (IllegalStateException invalidTransition) {
      throw conflict(invalidTransition.getMessage());
    }
  }

  private UserAccount findByEmail(String email) {
    return accounts.findByEmail(email).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USUARIO_NO_ENCONTRADO", "No se encontró el usuario autenticado"));
  }
  private ApiException validation(String message) { return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "REGLA_DE_NEGOCIO", message); }
  private ApiException conflict(String message) { return new ApiException(HttpStatus.CONFLICT, "CONFLICTO", message); }
}
