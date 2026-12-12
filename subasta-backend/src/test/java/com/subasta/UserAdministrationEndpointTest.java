package com.subasta;

import com.subasta.infrastructure.adapter.out.persistence.entity.UserEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.UserJpaRepository;
import com.subasta.infrastructure.config.JwtTokenService;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@AutoConfigureMockMvc
class UserAdministrationEndpointTest {
  @Autowired MockMvc mvc;
  @Autowired UserJpaRepository users;
  @Autowired JwtTokenService tokens;
  @Autowired org.springframework.security.crypto.password.PasswordEncoder passwords;
  @BeforeEach void clean() { users.deleteAll(); }

  @Test void currentUserCanReadProfileAndAcceptTerms() throws Exception {
    users.save(new UserEntity("staff@example.com", "hash", "CONTROLER", Instant.now()));
    String access = bearer("staff@example.com", "CONTROLER");
    mvc.perform(get("/api/v1/users/me").header("Authorization", access))
        .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("staff@example.com"));
    mvc.perform(post("/api/v1/users/me/terms-acceptance").header("Authorization", access)
        .contentType(MediaType.APPLICATION_JSON).content("{\"version\":\"2026-12\"}"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.termsVersion").value("2026-12"));
  }

  @Test void nonAdministratorCannotCreateStaff() throws Exception {
    mvc.perform(post("/api/v1/users/staff").header("Authorization", bearer("buyer@example.com", "COMPRADOR"))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"password\":\"LongPassword!2026\",\"role\":\"CONTROLER\"}"))
        .andExpect(status().isForbidden());
  }

  @Test void administratorCanCreateOnlySupportedStaffRoles() throws Exception {
    mvc.perform(post("/api/v1/users/staff").header("Authorization", bearer("admin@example.com", "ADMINISTRADOR"))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"control@example.com\",\"password\":\"LongPassword!2026\",\"role\":\"CONTROLER\"}"))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.role").value("CONTROLER"));
  }

  @Test void administratorCanAnonymizeAndReplacePersonalData() throws Exception {
    UserEntity saved = users.save(new UserEntity("owner@example.com", "hash", "COMPRADOR", Instant.now()));
    mvc.perform(patch("/api/v1/users/" + saved.getId() + "/status")
        .header("Authorization", bearer("admin@example.com", "ADMINISTRADOR"))
        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"ANONIMIZAR\",\"reason\":\"Solicitud ARCO\"}"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ANONIMIZADO"))
        .andExpect(jsonPath("$.email").value(org.hamcrest.Matchers.containsString("@anonimizado.invalid")));
  }

  @Test void passwordChangeRequiresAndValidatesCurrentPassword() throws Exception {
    mvc.perform(post("/api/v1/users/staff").header("Authorization", bearer("admin@example.com", "ADMINISTRADOR"))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"control@example.com\",\"password\":\"LongPassword!2026\",\"role\":\"CONTROLER\"}"));
    mvc.perform(patch("/api/v1/users/me/security").header("Authorization", bearer("control@example.com", "CONTROLER"))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"currentPassword\":\"wrong-password\",\"newPassword\":\"AnotherLongPassword!2026\"}"))
        .andExpect(status().isForbidden());
    mvc.perform(patch("/api/v1/users/me/security").header("Authorization", bearer("control@example.com", "CONTROLER"))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"currentPassword\":\"LongPassword!2026\",\"newPassword\":\"AnotherLongPassword!2026\"}"))
        .andExpect(status().isOk());
    assertTrue(passwords.matches("AnotherLongPassword!2026", users.findByEmailIgnoreCase("control@example.com").orElseThrow().getPasswordHash()));
  }

  private String bearer(String email, String role) {
    return "Bearer " + tokens.issue(email, JwtTokenService.ACCESS_TOKEN, List.of(role), 600);
  }
}
