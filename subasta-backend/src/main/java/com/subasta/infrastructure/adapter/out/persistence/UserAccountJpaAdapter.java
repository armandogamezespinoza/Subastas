package com.subasta.infrastructure.adapter.out.persistence;

import com.subasta.domain.model.UserAccount;
import com.subasta.domain.port.out.UserAccountRepositoryPort;
import com.subasta.infrastructure.adapter.out.persistence.entity.UserEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.UserJpaRepository;
import com.subasta.infrastructure.config.OtpCodeCipher;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class UserAccountJpaAdapter implements UserAccountRepositoryPort {
  private final UserJpaRepository repository;
  private final OtpCodeCipher cipher;
  public UserAccountJpaAdapter(UserJpaRepository repository, OtpCodeCipher cipher) { this.repository = repository; this.cipher = cipher; }
  @Override @Transactional(readOnly = true) public Optional<UserAccount> findById(UUID id) {
    return repository.findById(id).map(entity -> entity.toDomain(cipher));
  }
  @Override @Transactional(readOnly = true) public Optional<UserAccount> findByEmail(String email) {
    return repository.findByEmailIgnoreCase(email).map(entity -> entity.toDomain(cipher));
  }
  @Override @Transactional(readOnly = true) public List<UserAccount> findAll() {
    return repository.findAll().stream().map(entity -> entity.toDomain(cipher)).toList();
  }
  @Override @Transactional public UserAccount save(UserAccount account) {
    UserEntity entity = repository.findById(account.id()).orElseGet(() -> UserEntity.fromDomain(account, Instant.now(), cipher));
    entity.updateFromDomain(account, cipher);
    return repository.save(entity).toDomain(cipher);
  }
}
