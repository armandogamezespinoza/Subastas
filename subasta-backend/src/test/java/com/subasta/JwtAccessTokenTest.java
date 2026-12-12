package com.subasta;

import com.subasta.infrastructure.config.JwtTokenService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class JwtAccessTokenTest {
  @Autowired MockMvc mvc;
  @Autowired JwtTokenService tokens;

  @Test void emailVerifiedTokenDoesNotAuthenticateProtectedEndpoints() throws Exception {
    String token = tokens.issue("person@example.com", JwtTokenService.EMAIL_VERIFIED, java.util.List.of(), 600);
    mvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isUnauthorized());
  }

  @Test void accessTokenAuthenticatesProtectedRequests() throws Exception {
    String token = tokens.issue("person@example.com", JwtTokenService.ACCESS_TOKEN, java.util.List.of("COMPRADOR"), 600);
    mvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isNotFound());
  }

  @Test void roleDoesNotGrantAdministratorAccess() throws Exception {
    String token = tokens.issue("person@example.com", JwtTokenService.ACCESS_TOKEN, java.util.List.of("COMPRADOR"), 600);
    mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/users/staff")
        .header("Authorization", "Bearer " + token).contentType("application/json").content("{}"))
        .andExpect(status().isForbidden());
  }

  @Test void missingTokenCannotAuthenticateProtectedEndpoints() throws Exception {
    mvc.perform(get("/api/v1/users/me")).andExpect(status().isUnauthorized());
  }
}
