package com.subasta.domain.port.in;

import com.subasta.domain.enums.Role;
import com.subasta.domain.model.UserAccount;
import java.util.List;
import java.util.UUID;

public interface UserAdministrationUseCase {
  UserAccount getCurrent(String email);
  UserAccount updateSecurity(String email, String currentPassword, String newPassword,
      Boolean twoFactorEnabled, String twoFactorSecret, String twoFactorCode);
  UserAccount acceptTerms(String email, String version);
  List<UserAccount> listUsers();
  UserAccount createStaff(String email, String password, Role role);
  UserAccount updateStatus(String actorEmail, UUID userId, String action, String reason);
}
