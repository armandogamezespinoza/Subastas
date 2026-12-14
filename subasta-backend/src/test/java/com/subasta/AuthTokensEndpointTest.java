package com.subasta;
import com.subasta.infrastructure.adapter.out.persistence.entity.UserEntity;import com.subasta.infrastructure.adapter.out.persistence.repository.UserJpaRepository;import com.subasta.infrastructure.config.JwtTokenService;import java.time.Instant;import java.util.List;import org.junit.jupiter.api.*;import org.springframework.beans.factory.annotation.Autowired;import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;import org.springframework.boot.test.context.SpringBootTest;import org.springframework.http.MediaType;import org.springframework.security.crypto.password.PasswordEncoder;import org.springframework.test.web.servlet.MockMvc;import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest @AutoConfigureMockMvc class AuthTokensEndpointTest{
 @Autowired MockMvc mvc;@Autowired UserJpaRepository users;@Autowired PasswordEncoder encoder;@Autowired JwtTokenService tokens;@Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;@Autowired com.subasta.infrastructure.adapter.out.persistence.repository.VerifiedEmailTokenJpaRepository verified;
 @BeforeEach void clear(){verified.deleteAll();users.deleteAll();jdbc.update("delete from revoked_session");}
 @Test void administratorCanAuthenticateUseMeAndRotateRefreshToken()throws Exception{
   var admin=new UserEntity("admin-auth@example.com",encoder.encode("AdminPassword!2026"),"ADMINISTRADOR",Instant.now());admin.activateOnboarding();users.save(admin);
   var login=mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"password\",\"identifier\":\"admin-auth@example.com\",\"password\":\"AdminPassword!2026\"}"))
       .andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").exists()).andReturn();
   var mapper=new com.fasterxml.jackson.databind.ObjectMapper();var credentials=mapper.readTree(login.getResponse().getContentAsString());
   String access=credentials.get("accessToken").asText(),refresh=credentials.get("refreshToken").asText();
   mvc.perform(get("/api/v1/users/me").header("Authorization","Bearer "+access)).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMINISTRADOR"));
   var renewed=mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"refresh_token\",\"refreshToken\":\""+refresh+"\"}"))
       .andExpect(status().isOk()).andReturn();
   var rotated=mapper.readTree(renewed.getResponse().getContentAsString());
   org.junit.jupiter.api.Assertions.assertNotEquals(refresh,rotated.get("refreshToken").asText());
   mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"refresh_token\",\"refreshToken\":\""+refresh+"\"}"))
       .andExpect(status().isUnauthorized());
 }
 @Test void unverifiedEmailWithCorrectPasswordReturnsClearForbiddenMessage()throws Exception{
   users.save(new UserEntity("unverified@example.com",encoder.encode("PasswordTest!2026"),"VENDEDOR",Instant.now()));
   mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"password\",\"identifier\":\"unverified@example.com\",\"password\":\"PasswordTest!2026\"}"))
       .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("CORREO_NO_VERIFICADO"))
       .andExpect(jsonPath("$.message").value("Aún no has verificado tu correo electrónico. Revisa tu bandeja de entrada para confirmarlo antes de iniciar sesión."));
 }
 @Test void loginRequiresVerifiedAndActiveProfileThenAllowsAccessRefreshRotationAndRevocation()throws Exception{
   var inactive=new UserEntity("pending@example.com",encoder.encode("PasswordTest!2026"),"COMPRADOR",Instant.now());inactive.activateOnboarding();users.save(inactive);jdbc.update("update users set activo=false,estatus_perfil='APROBADO' where email=?","pending@example.com");
   mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"password\",\"identifier\":\"pending@example.com\",\"password\":\"PasswordTest!2026\"}")).andExpect(status().isForbidden());
   var active=new UserEntity("active@example.com",encoder.encode("PasswordTest!2026"),"COMPRADOR",Instant.now());active.activateOnboarding();users.save(active);
   var login=mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"password\",\"identifier\":\"active@example.com\",\"password\":\"PasswordTest!2026\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").exists()).andReturn();
   var json=new com.fasterxml.jackson.databind.ObjectMapper().readTree(login.getResponse().getContentAsString());String access=json.get("accessToken").asText(),refresh=json.get("refreshToken").asText();
   mvc.perform(get("/api/v1/users/me").header("Authorization","Bearer "+access)).andExpect(status().isOk());
   var renewed=mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"refresh_token\",\"refreshToken\":\""+refresh+"\"}")).andExpect(status().isOk()).andReturn();
   mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"refresh_token\",\"refreshToken\":\""+refresh+"\"}")).andExpect(status().isUnauthorized());
   String renewedAccess=new com.fasterxml.jackson.databind.ObjectMapper().readTree(renewed.getResponse().getContentAsString()).get("accessToken").asText();
   mvc.perform(delete("/api/v1/auth/tokens/current").header("Authorization","Bearer "+renewedAccess)).andExpect(status().isNoContent());
   mvc.perform(get("/api/v1/users/me").header("Authorization","Bearer "+renewedAccess)).andExpect(status().isUnauthorized());
   mvc.perform(get("/api/v1/users/me").header("Authorization","Bearer "+tokens.issue("active@example.com",JwtTokenService.EMAIL_VERIFIED,List.of(),600))).andExpect(status().isUnauthorized());
 }
 @Test void verifiedEmailTokenResetsPasswordOnceAndCannotAuthenticateProtectedRoutes()throws Exception{
   var user=new UserEntity("reset@example.com",encoder.encode("PasswordBefore!2026"),"COMPRADOR",Instant.now());user.activateOnboarding();users.save(user);
   String proof=tokens.issue("reset@example.com",JwtTokenService.EMAIL_VERIFIED,List.of(),600);
   mvc.perform(post("/api/v1/auth/password-resets").contentType(MediaType.APPLICATION_JSON).content("{\"verifiedEmailToken\":\""+proof+"\",\"newPassword\":\"PasswordAfter!2026\"}")).andExpect(status().isOk());
   mvc.perform(post("/api/v1/auth/password-resets").contentType(MediaType.APPLICATION_JSON).content("{\"verifiedEmailToken\":\""+proof+"\",\"newPassword\":\"PasswordAfter!2026\"}")).andExpect(status().isUnprocessableEntity());
   mvc.perform(post("/api/v1/auth/tokens").contentType(MediaType.APPLICATION_JSON).content("{\"grantType\":\"password\",\"identifier\":\"reset@example.com\",\"password\":\"PasswordAfter!2026\"}")).andExpect(status().isOk());
 }
}
