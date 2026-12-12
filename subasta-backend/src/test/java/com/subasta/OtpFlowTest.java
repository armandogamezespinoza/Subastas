package com.subasta;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.subasta.infrastructure.adapter.out.persistence.entity.UserEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.OtpChallengeJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.OutboxEventJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.UserJpaRepository;
import com.subasta.infrastructure.config.JwtTokenService;
import com.subasta.infrastructure.config.OtpCodeCipher;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@AutoConfigureMockMvc
class OtpFlowTest {
  @Autowired MockMvc mvc;
  @Autowired UserJpaRepository users;
  @Autowired OtpChallengeJpaRepository challenges;
  @Autowired OutboxEventJpaRepository outbox;
  @Autowired OtpCodeCipher cipher;
  @Autowired ObjectMapper mapper;
  @Autowired JwtTokenService tokens;

  @BeforeEach void clearState() {
    challenges.deleteAll(); outbox.deleteAll(); users.deleteAll();
  }

  @Test void registrationOtpRefusesAlreadyRegisteredEmail() throws Exception {
    users.save(new UserEntity("taken@example.com", "unused", "COMPRADOR", Instant.now()));
    mvc.perform(post("/api/v1/auth/otp/send").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"taken@example.com\",\"proposito\":\"REGISTRO\"}"))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("El correo electrónico ya se encuentra registrado en la plataforma"));
  }

  @Test void otpIsPersistedHashedAndCooldownIsEnforced() throws Exception {
    mvc.perform(post("/api/v1/auth/otp/send").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"proposito\":\"REGISTRO\"}"))
        .andExpect(status().isAccepted());
    assertEquals(1, challenges.count());
    var challenge = challenges.findAll().getFirst();
    var mail = mapper.readTree(outbox.findAll().getFirst().getPayload());
    String code = cipher.decrypt(mail.get("encryptedCode").asText());
    assertNotEquals(code, challenge.getCodeHash());
    mvc.perform(post("/api/v1/auth/otp/send").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"proposito\":\"REGISTRO\"}"))
        .andExpect(status().isTooManyRequests());
  }

  @Test void successfulOtpReturnsSingleUseEmailVerifiedToken() throws Exception {
    mvc.perform(post("/api/v1/auth/otp/send").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"proposito\":\"REGISTRO\"}"));
    String code = cipher.decrypt(mapper.readTree(outbox.findAll().getFirst().getPayload()).get("encryptedCode").asText());
    String result = mvc.perform(post("/api/v1/auth/otp/verify").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"code\":\""+code+"\"}"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.expiresInSeconds").value(600))
        .andReturn().getResponse().getContentAsString();
    String token = mapper.readTree(result).get("verifiedEmailToken").asText();
    assertEquals("new@example.com", tokens.parse(token).getSubject());
    assertEquals(JwtTokenService.EMAIL_VERIFIED, tokens.parse(token).get("type", String.class));
    mvc.perform(post("/api/v1/auth/otp/verify").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"code\":\""+code+"\"}"))
        .andExpect(status().isUnprocessableEntity());
  }

  @Test void thirdWrongCodeInvalidatesChallenge() throws Exception {
    mvc.perform(post("/api/v1/auth/otp/send").contentType(MediaType.APPLICATION_JSON)
        .content("{\"email\":\"new@example.com\",\"proposito\":\"REGISTRO\"}"));
    for (int attempt=0; attempt<3; attempt++) {
      mvc.perform(post("/api/v1/auth/otp/verify").contentType(MediaType.APPLICATION_JSON)
          .content("{\"email\":\"new@example.com\",\"code\":\"000000\"}"))
          .andExpect(status().isUnprocessableEntity());
    }
    assertEquals(3, challenges.findAll().getFirst().getFailedAttempts());
  }
}
