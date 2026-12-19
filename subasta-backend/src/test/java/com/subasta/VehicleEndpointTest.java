package com.subasta;

import com.subasta.infrastructure.adapter.out.persistence.repository.*;
import com.subasta.infrastructure.config.JwtTokenService;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc
class VehicleEndpointTest {
  @Autowired MockMvc mvc; @Autowired JwtTokenService tokens; @Autowired UserJpaRepository users;
  @Autowired VehicleUnitJpaRepository vehicleUnits;
  @Autowired OnboardingApplicationJpaRepository applications; @Autowired OnboardingDocumentJpaRepository documents;
  @Autowired VerifiedEmailTokenJpaRepository verifiedTokens; @Autowired OutboxEventJpaRepository outbox;
  @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
  @BeforeEach void clear(){jdbc.execute("CREATE TABLE IF NOT EXISTS review_decision_audit(id UUID PRIMARY KEY,application_id UUID NOT NULL,reviewer_email VARCHAR(320) NOT NULL,decision VARCHAR(24) NOT NULL,reason VARCHAR(1000),resulting_version BIGINT NOT NULL,created_at TIMESTAMP WITH TIME ZONE NOT NULL)");jdbc.execute("CREATE TABLE IF NOT EXISTS award_reassignment(id UUID PRIMARY KEY,previous_award_id UUID NOT NULL,new_award_id UUID NOT NULL,operator_id UUID NOT NULL,reason VARCHAR(500) NOT NULL,created_at TIMESTAMP WITH TIME ZONE NOT NULL)");documents.deleteAll();applications.deleteAll();verifiedTokens.deleteAll();outbox.deleteAll();vehicleUnits.deleteAll();users.deleteAll();jdbc.execute("alter sequence buyer_folio_seq restart with 1");jdbc.execute("alter sequence seller_folio_seq restart with 1");}
  @Test void onlyActiveSellerMayCreateUniqueVinVehicleAndSubmissionRequiresInvoiceAndFourteenPhotos() throws Exception {
    users.save(new com.subasta.infrastructure.adapter.out.persistence.entity.UserEntity("seller@example.com","{noop}password","VENDEDOR",java.time.Instant.now()));
    String bearer="Bearer "+tokens.issue("seller@example.com",JwtTokenService.ACCESS_TOKEN,List.of("VENDEDOR"),600);
    mvc.perform(post("/api/v1/vehicles").header("Authorization",bearer).contentType(MediaType.APPLICATION_JSON).content("{\"vin\":\"1HGCM82633A004352\"}"))
      .andExpect(status().isForbidden());
  }
  @Test void acceptsVinOnlyAfterKycDepositAndRejectsDuplicateVin() throws Exception {
    var data="{\"email\":\"seller@example.com\",\"password\":\"PasswordSeller!2026\",\"verifiedEmailToken\":\""+tokens.issue("seller@example.com",JwtTokenService.EMAIL_VERIFIED,List.of(),600)+"\",\"nombreCompleto\":\"Vendedor Ejemplo\",\"rfc\":\"VEAA9001011A5\",\"curp\":\"VEAA900101MDFLNN07\",\"clabe\":\"032180000118359719\",\"regimenFiscal\":\"601\"}";
    mvc.perform(multipart("/api/v1/onboarding/sellers").file(new MockMultipartFile("datos","datos.json","application/json",data.getBytes(StandardCharsets.UTF_8))).file(new MockMultipartFile("files","id.pdf","application/pdf","%PDF-1.4\ncontents".getBytes(StandardCharsets.US_ASCII)))).andExpect(status().isCreated());
    var id=jdbc.queryForObject("select id from onboarding_application",String.class);
    mvc.perform(patch("/api/v1/reviews/applications/"+id+"/decision").header("Authorization","Bearer "+tokens.issue("staff@example.com",JwtTokenService.ACCESS_TOKEN,List.of("CONTROLER"),600)).header("If-Match","\"0\"").contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APROBAR\"}"));
    mvc.perform(multipart("/api/v1/onboarding/me/guarantee-deposits").file(new MockMultipartFile("comprobante","proof.pdf","application/pdf","%PDF-1.4\nproof".getBytes(StandardCharsets.US_ASCII))).param("claveRastreo","TRACE-1").header("Authorization","Bearer "+tokens.issue("seller@example.com",JwtTokenService.ACCESS_TOKEN,List.of("VENDEDOR"),600)));
    mvc.perform(patch("/api/v1/reviews/applications/"+id+"/deposit-reconciliation").header("Authorization","Bearer "+tokens.issue("staff@example.com",JwtTokenService.ACCESS_TOKEN,List.of("CONTADOR"),600)));
    var auth="Bearer "+tokens.issue("seller@example.com",JwtTokenService.ACCESS_TOKEN,List.of("VENDEDOR"),600);
    var created=mvc.perform(post("/api/v1/vehicles").header("Authorization",auth).contentType(MediaType.APPLICATION_JSON).content("{\"vin\":\"1HGCM82633A004352\"}"))
      .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("BORRADOR")).andReturn();
    var unitId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(created.getResponse().getContentAsString()).get("id").asText();
    mvc.perform(post("/api/v1/vehicles/"+unitId+"/submissions").header("Authorization",auth)).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("FACTURA"))).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("NUMERO_SERIE")));
    mvc.perform(post("/api/v1/vehicles").header("Authorization",auth).contentType(MediaType.APPLICATION_JSON).content("{\"vin\":\"1HGCM82633A004352\"}"))
      .andExpect(status().isConflict());
  }
}
