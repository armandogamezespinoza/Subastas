package com.subasta.domain.port.out;

import com.subasta.domain.model.UserAccount;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserAccountRepositoryPort {
  Optional<UserAccount> findById(UUID id);
  Optional<UserAccount> findByEmail(String email);
  List<UserAccount> findAll();
  UserAccount save(UserAccount account);
}
