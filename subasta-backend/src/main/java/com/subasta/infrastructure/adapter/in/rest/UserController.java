package com.subasta.infrastructure.adapter.in.rest;

import com.subasta.domain.enums.Role;
import com.subasta.domain.model.UserAccount;
import com.subasta.domain.port.in.UserAdministrationUseCase;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {
  private final UserAdministrationUseCase users;
  public UserController(UserAdministrationUseCase users) { this.users = users; }

  @GetMapping("/me") public UserResponse me(Authentication authentication) { return UserResponse.from(users.getCurrent(authentication.getName())); }

  @PatchMapping("/me/security")
  public UserResponse updateSecurity(Authentication auth, @Valid @RequestBody SecurityRequest request) {
    return UserResponse.from(users.updateSecurity(auth.getName(), request.currentPassword(), request.newPassword(),
        request.twoFactorEnabled(), request.twoFactorSecret(), request.twoFactorCode()));
  }

  @PostMapping("/me/terms-acceptance")
  public UserResponse acceptTerms(Authentication auth, @Valid @RequestBody TermsRequest request) {
    return UserResponse.from(users.acceptTerms(auth.getName(), request.version()));
  }

  @GetMapping public PageResponse<UserResponse> list(@RequestParam(defaultValue="1") int pageNumber,
      @RequestParam(defaultValue="25") int pageSize) {
    List<UserAccount> all = users.listUsers();
    int size = Math.clamp(pageSize, 1, 100);
    int page = Math.max(pageNumber, 1);
    int from = Math.min((page - 1) * size, all.size());
    int to = Math.min(from + size, all.size());
    int count = (int) Math.ceil((double) all.size() / size);
    return new PageResponse<>(all.subList(from, to).stream().map(UserResponse::from).toList(), size, page,
        all.size(), count, "/api/v1/users?pageNumber=1&pageSize="+size,
        page < count ? "/api/v1/users?pageNumber="+(page+1)+"&pageSize="+size : null,
        "/api/v1/users?pageNumber="+count+"&pageSize="+size);
  }

  @PostMapping("/staff")
  public ResponseEntity<UserResponse> createStaff(@Valid @RequestBody CreateStaffRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED).body(UserResponse.from(users.createStaff(request.email(), request.password(), Role.valueOf(request.role()))));
  }

  @PatchMapping("/{userId}/status")
  public UserResponse updateStatus(Authentication auth, @PathVariable UUID userId, @Valid @RequestBody StatusRequest request) {
    return UserResponse.from(users.updateStatus(auth.getName(), userId, request.action(), request.reason()));
  }

  public record SecurityRequest(@NotBlank String currentPassword, @Size(min=12) String newPassword,
      Boolean twoFactorEnabled, @Size(max=64) String twoFactorSecret, String twoFactorCode) {}
  public record TermsRequest(@NotBlank @Size(max=32) String version) {}
  public record CreateStaffRequest(@jakarta.validation.constraints.Email @NotBlank String email,
      @NotBlank @Size(min=12) String password,
      @Pattern(regexp="CONTROLER|MODERADOR|OPERADOR_SUBASTA|CONTADOR|RESGUARDO") String role) {}
  public record StatusRequest(@Pattern(regexp="ACTIVAR|SUSPENDER|ANONIMIZAR") String action, @NotBlank String reason) {}
  public record UserResponse(UUID id, String email, String role, String status, boolean active,
      boolean emailVerified, boolean twoFactorEnabled, String termsVersion, Instant termsAcceptedAt) {
    static UserResponse from(UserAccount user) { return new UserResponse(user.id(), user.email().value(), user.role().name(), user.status().name(),
        user.active(), user.emailVerified(), user.twoFactorEnabled(), user.termsVersion(), user.termsAcceptedAt()); }
  }
  public record PageResponse<T>(List<T> entities, int pageSize, int pageNumber, int total, int pageCount,
      String firstUri, String nextUri, String lastUri) {}
}
