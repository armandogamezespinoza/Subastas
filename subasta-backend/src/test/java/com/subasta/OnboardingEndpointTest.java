package com.subasta;

import com.subasta.infrastructure.adapter.out.persistence.repository.*;
import com.subasta.infrastructure.config.JwtTokenService;
import com.subasta.infrastructure.adapter.out.messaging.OutboxEmailWorker;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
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
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.reset;
import org.mockito.ArgumentCaptor;

@SpringBootTest
@AutoConfigureMockMvc
class OnboardingEndpointTest {
  @Autowired MockMvc mvc;
  @Autowired JwtTokenService tokens;
  @Autowired UserJpaRepository users;
  @Autowired OnboardingApplicationJpaRepository applications;
  @Autowired OnboardingDocumentJpaRepository documents;
  @Autowired VerifiedEmailTokenJpaRepository verifiedTokens;
  @Autowired OutboxEventJpaRepository outbox;
  @Autowired OutboxEmailWorker outboxWorker;
  @MockBean JavaMailSender mailSender;
  @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
  private final byte[] pdf="%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF".getBytes(StandardCharsets.US_ASCII);

  @BeforeEach void clear() { reset(mailSender); jdbc.execute("CREATE TABLE IF NOT EXISTS review_decision_audit(id UUID PRIMARY KEY,application_id UUID NOT NULL,reviewer_email VARCHAR(320) NOT NULL,decision VARCHAR(24) NOT NULL,reason VARCHAR(1000),resulting_version BIGINT NOT NULL,created_at TIMESTAMP WITH TIME ZONE NOT NULL)"); jdbc.update("delete from review_decision_audit"); documents.deleteAll(); applications.deleteAll(); verifiedTokens.deleteAll(); outbox.deleteAll(); users.deleteAll(); jdbc.execute("alter sequence buyer_folio_seq restart with 1"); jdbc.execute("alter sequence seller_folio_seq restart with 1"); }

  @Test void createsBuyerWithVerifiedExactEmailAndSequentialFolio() throws Exception {
    var response = createBuyer("buyer@example.com", token("buyer@example.com"), file("id.pdf", pdf));
    response.andExpect(status().isCreated()).andExpect(jsonPath("$.folio").value("CMP-0001"))
        .andExpect(jsonPath("$.status").value("ENVIADO"));
  }

  @Test void verifiedEmailTokenCannotBeReused() throws Exception {
    String token = token("buyer@example.com");
    createBuyer("buyer@example.com", token, file("id.pdf", pdf)).andExpect(status().isCreated());
    createBuyer("buyer@example.com", token, file("other.pdf", "%PDF-1.4\nsecond".getBytes(StandardCharsets.US_ASCII)))
        .andExpect(status().isConflict());
  }

  @Test void rejectsTokenForDifferentEmailAndRejectsInvalidSellerClabe() throws Exception {
    createBuyer("someone@example.com", token("someone@example.com"), file("id.pdf", pdf), "other@example.com")
        .andExpect(status().isForbidden());
    String datos = "{\"email\":\"seller@example.com\",\"password\":\"PasswordSeller!2026\",\"verifiedEmailToken\":\""+
        token("seller@example.com")+"\",\"nombreCompleto\":\"Vendedor Ejemplo\",\"rfc\":\"VEAA9001011A5\",\"curp\":\"VEAA900101MDFLNN07\",\"clabe\":\"032180000118359710\"}";
    mvc.perform(multipart("/api/v1/onboarding/sellers").file(jsonPart(datos)).file(file("id.pdf",pdf)))
        .andExpect(status().isUnprocessableEntity());
  }

  @Test void sellerGetsVendorFolioAndDuplicateDocumentHashIsRejectedAcrossProfiles() throws Exception {
    String token=token("seller@example.com");
    String data="{\"email\":\"seller@example.com\",\"password\":\"PasswordSeller!2026\",\"verifiedEmailToken\":\""+token+"\",\"nombreCompleto\":\"Vendedor Ejemplo\",\"rfc\":\"VEAA9001011A5\",\"curp\":\"VEAA900101MDFLNN07\",\"clabe\":\"032180000118359719\",\"regimenFiscal\":\"601\"}";
    mvc.perform(multipart("/api/v1/onboarding/sellers").file(jsonPart(data)).file(file("invoice.pdf",pdf)))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.folio").value("VND-0001"));
    createBuyerWithIdentity("buyer@example.com",token("buyer@example.com"),file("same.pdf",pdf),"GODE561231GR8","GODE561231MDFRRN00")
        .andExpect(status().isConflict());
  }

  @Test void reviewApprovalCreatesFrozenDepositAndReconciliationActivatesAccount() throws Exception {
    String raw=createBuyer("buyer@example.com",token("buyer@example.com"),file("id.pdf",pdf)).andReturn().getResponse().getContentAsString();
    var tree=new com.fasterxml.jackson.databind.ObjectMapper().readTree(raw); String applicationId=tree.get("id").asText();
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content("{\"decision\":\"VERIFICAR\"}"))
        .andExpect(status().isOk()).andExpect(header().string("ETag","\"1\""))
        .andExpect(jsonPath("$.depositReference").value(org.hamcrest.Matchers.matchesRegex("CMP-0001-[0-9]{6}")))
        .andExpect(jsonPath("$.depositAmount").value("5000.00"));
    assertEquals(2,outbox.count());
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content("{\"decision\":\"VERIFICAR\"}"))
        .andExpect(status().isPreconditionFailed());
    mvc.perform(multipart("/api/v1/onboarding/me/guarantee-deposits").file(new MockMultipartFile("comprobante", "proof.pdf", "application/pdf", "%PDF-1.4\nproof".getBytes(StandardCharsets.US_ASCII)))
        .param("claveRastreo","TRACKING-123").header("Authorization",bearer("buyer@example.com","COMPRADOR")))
        .andExpect(status().isAccepted());
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/deposit-reconciliation")
        .header("Authorization",bearer("counter@example.com","CONTADOR")))
        .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(true));
    assertTrue(users.findByEmailIgnoreCase("buyer@example.com").orElseThrow().isActive());
  }

  @Test void reviewDetailIncludesContactAndBankDataAndDecisionNeedsReasonForReturn() throws Exception {
    String raw=createBuyer("buyer@example.com",token("buyer@example.com"),file("id.pdf",pdf)).andReturn().getResponse().getContentAsString();
    String applicationId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(raw).get("id").asText();
    mvc.perform(get("/api/v1/reviews/applications/"+applicationId).header("Authorization",bearer("reviewer@example.com","CONTROLER")))
        .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("buyer@example.com"))
        .andExpect(jsonPath("$.clabe").value(org.hamcrest.Matchers.nullValue())).andExpect(jsonPath("$.depositProofSubmitted").value(false));
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content("{\"decision\":\"DEVOLVER\",\"reason\":\"\"}"))
        .andExpect(status().isUnprocessableEntity());
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content("{\"decision\":\"DEVOLVER\",\"reason\":\"Falta el comprobante de domicilio\"}"))
        .andExpect(status().isOk());
    assertEquals("Falta el comprobante de domicilio",jdbc.queryForObject("select reason from review_decision_audit where application_id=?",String.class,java.util.UUID.fromString(applicationId)));
  }

  @Test void rejectedApplicationSendsApplicantEmailWithFolioAndReviewerReason() throws Exception {
    String raw=createBuyer("buyer@example.com",token("buyer@example.com"),file("id.pdf",pdf)).andReturn().getResponse().getContentAsString();
    String applicationId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(raw).get("id").asText();
    String reason="La identificación está vencida; carga una vigente.";
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content(new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(java.util.Map.of("decision","RECHAZAR","reason",reason))))
        .andExpect(status().isOk());

    outboxWorker.deliverPendingMessages();

    ArgumentCaptor<SimpleMailMessage> mail=ArgumentCaptor.forClass(SimpleMailMessage.class);
    verify(mailSender).send(mail.capture());
    assertArrayEquals(new String[]{"buyer@example.com"},mail.getValue().getTo());
    assertTrue(mail.getValue().getText().contains("CMP-0001"));
    assertTrue(mail.getValue().getText().contains(reason));
  }

  @Test void activeBuyerCanRequestSellerProfileWithSameIdentityAndGetsVendorFolio() throws Exception {
    activateBuyer("upgrade@example.com","GODE561231GR8","GODE561231MDFRRN00");
    var buyer=users.findByEmailIgnoreCase("upgrade@example.com").orElseThrow();
    String datos="{\"rfc\":\"GODE561231GR8\",\"clabe\":\"032180000118359719\",\"regimenFiscal\":\"601\"}";
    String response=mvc.perform(multipart("/api/v1/onboarding/me/seller").file(jsonPart(datos)).file(file("seller-support.pdf","%PDF-1.4\nseller-support".getBytes(StandardCharsets.US_ASCII)))
        .header("Authorization",bearer("upgrade@example.com","COMPRADOR")))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.folio").value("VND-0001"))
        .andExpect(jsonPath("$.role").value("VENDEDOR")).andExpect(jsonPath("$.status").value("EN_REVISION"))
        .andExpect(jsonPath("$.regimenFiscal").value("601")).andReturn().getResponse().getContentAsString();
    var sellerTree=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response);
    assertEquals(buyer.getId().toString(),sellerTree.get("userId").asText());
    assertEquals("COMPRADOR",applications.findByUserIdAndRole(buyer.getId(),"COMPRADOR").orElseThrow().toDomain().role().name());
    assertEquals(2,applications.findAll().size());
  }

  @Test void sellerUpgradeRejectsRfcOwnedByAnotherAccount() throws Exception {
    activateBuyer("owner@example.com","GODE561231GR8","GODE561231MDFRRN00");
    activateBuyer("upgrade@example.com","DULL8501011A6","DULL850101HDFRRS05");
    String datos="{\"rfc\":\"GODE561231GR8\",\"clabe\":\"032180000118359719\",\"regimenFiscal\":\"601\"}";
    mvc.perform(multipart("/api/v1/onboarding/me/seller").file(jsonPart(datos)).file(file("seller-support.pdf","%PDF-1.4\nseller-support".getBytes(StandardCharsets.US_ASCII)))
        .header("Authorization",bearer("upgrade@example.com","COMPRADOR")))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("El RFC ya se encuentra registrado por otra cuenta"));
  }

  @Test void sellerDepositOfThreeThousandActivatesUpgradedSellerProfile() throws Exception {
    activateBuyer("upgrade@example.com","GODE561231GR8","GODE561231MDFRRN00");
    String datos="{\"rfc\":\"GODE561231GR8\",\"clabe\":\"032180000118359719\",\"regimenFiscal\":\"601\"}";
    String response=mvc.perform(multipart("/api/v1/onboarding/me/seller").file(jsonPart(datos)).file(file("seller-support.pdf","%PDF-1.4\nseller-support".getBytes(StandardCharsets.US_ASCII)))
        .header("Authorization",bearer("upgrade@example.com","COMPRADOR"))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    String sellerId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();
    mvc.perform(patch("/api/v1/reviews/applications/"+sellerId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content("{\"decision\":\"APROBAR\"}"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.depositAmount").value("3000.00"))
        .andExpect(jsonPath("$.depositReference").value(org.hamcrest.Matchers.matchesRegex("VND-0001-[0-9]{6}")));
    mvc.perform(multipart("/api/v1/onboarding/me/seller/guarantee-deposits").file(new MockMultipartFile("comprobante","seller-proof.pdf","application/pdf","%PDF-1.4\nseller-deposit-proof".getBytes(StandardCharsets.US_ASCII)))
        .param("claveRastreo","SELLER-TRACKING").header("Authorization",bearer("upgrade@example.com","COMPRADOR")))
        .andExpect(status().isAccepted());
    mvc.perform(patch("/api/v1/reviews/applications/"+sellerId+"/deposit-reconciliation")
        .header("Authorization",bearer("counter@example.com","CONTADOR"))).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(true));
    mvc.perform(get("/api/v1/onboarding/me/seller").header("Authorization",bearer("upgrade@example.com","COMPRADOR")))
        .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIVO")).andExpect(jsonPath("$.active").value(true));
    mvc.perform(post("/api/v1/vehicles").header("Authorization",bearer("upgrade@example.com","COMPRADOR"))
        .contentType(MediaType.APPLICATION_JSON).content("{\"vin\":\"1HGCM82633A004352\",\"description\":\"Sedán 2022\"}"))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("BORRADOR"));
  }

  @Test void documentDownloadAllowsOwnerAndStaffButRejectsOtherApplicant() throws Exception {
    String response=createBuyer("owner@example.com",token("owner@example.com"),file("ine-owner.pdf",pdf)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    String applicationId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();
    var document=documents.findAll().getFirst();
    mvc.perform(get("/api/v1/reviews/applications/"+applicationId).header("Authorization",bearer("reviewer@example.com","CONTROLER")))
        .andExpect(status().isOk()).andExpect(jsonPath("$.documents[0].id").value(document.getId().toString()))
        .andExpect(jsonPath("$.documents[0].tipoDocumento").value("IDENTIFICACION"))
        .andExpect(jsonPath("$.documents[0].nombreArchivo").value("ine-owner.pdf"))
        .andExpect(jsonPath("$.documents[0].sha256Hash").isNotEmpty())
        .andExpect(jsonPath("$.documents[0].fechaExpiracion").doesNotExist());
    mvc.perform(get("/api/v1/reviews/documents/"+document.getId()+"/content").header("Authorization",bearer("owner@example.com","COMPRADOR")))
        .andExpect(status().isOk()).andExpect(content().contentType("application/pdf"));
    createBuyerWithIdentity("other@example.com",token("other@example.com"),file("other.pdf","%PDF-1.4\nother".getBytes(StandardCharsets.US_ASCII),"application/pdf"),"DULL8501011A6","DULL850101HDFRRS05").andExpect(status().isCreated());
    mvc.perform(get("/api/v1/reviews/documents/"+document.getId()+"/content").header("Authorization",bearer("other@example.com","COMPRADOR")))
        .andExpect(status().isForbidden());
  }

  @Test void approvedBuyerReceivesConfiguredSpeiDestinationAndFrozenPaymentFields() throws Exception {
    jdbc.update("insert into system_setting(setting_key,setting_value,updated_at) values(?,?,CURRENT_TIMESTAMP)","SUBASTA_BANK_ACCOUNT","032180000118359719");
    String response=createBuyer("buyer@example.com",token("buyer@example.com"),file("id.pdf",pdf)).andReturn().getResponse().getContentAsString();
    String applicationId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"VERIFICAR\"}"))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/onboarding/me").header("Authorization",bearer("buyer@example.com","COMPRADOR")))
        .andExpect(status().isOk()).andExpect(jsonPath("$.clabeDestino").value("032180000118359719"))
        .andExpect(jsonPath("$.montoMxn").value(5000.0)).andExpect(jsonPath("$.referenciaUnica").value(org.hamcrest.Matchers.matchesRegex("CMP-0001-[0-9]{6}")));
  }

  @Test void depositReconciliationEnforcesIfMatchWhenProvided() throws Exception {
    String raw=createBuyer("buyer@example.com",token("buyer@example.com"),file("id.pdf",pdf)).andReturn().getResponse().getContentAsString();
    String applicationId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(raw).get("id").asText();
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON)
        .content("{\"decision\":\"VERIFICAR\"}"))
        .andExpect(status().isOk());
    mvc.perform(multipart("/api/v1/onboarding/me/guarantee-deposits").file(new MockMultipartFile("comprobante","proof.pdf","application/pdf","%PDF-1.4\nproof".getBytes(StandardCharsets.US_ASCII)))
        .param("claveRastreo","TRACKING-ETAG").header("Authorization",bearer("buyer@example.com","COMPRADOR")))
        .andExpect(status().isAccepted());
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/deposit-reconciliation").header("If-Match","\"0\"")
        .header("Authorization",bearer("counter@example.com","CONTADOR")))
        .andExpect(status().isPreconditionFailed());
    mvc.perform(patch("/api/v1/reviews/applications/"+applicationId+"/deposit-reconciliation").header("If-Match","\"2\"")
        .header("Authorization",bearer("counter@example.com","CONTADOR")))
        .andExpect(status().isOk()).andExpect(header().string("ETag","\"3\"")).andExpect(jsonPath("$.active").value(true));
  }

  private String bearer(String email,String role){return "Bearer "+tokens.issue(email,JwtTokenService.ACCESS_TOKEN,List.of(role),600);}
  private org.springframework.test.web.servlet.ResultActions createBuyerWithIdentity(String email,String verifiedToken,MockMultipartFile file,String rfc,String curp)throws Exception{
    String datos="{\"email\":\""+email+"\",\"password\":\"PasswordBuyer!2026\",\"verifiedEmailToken\":\""+verifiedToken+"\",\"nombreCompleto\":\"Comprador Ejemplo\",\"rfc\":\""+rfc+"\",\"curp\":\""+curp+"\"}";
    return mvc.perform(multipart("/api/v1/onboarding/buyers").file(jsonPart(datos)).file(file));
  }
  private org.springframework.test.web.servlet.ResultActions createBuyer(String email,String verifiedToken,MockMultipartFile file) throws Exception {
    return createBuyer(email,verifiedToken,file,email);
  }
  private org.springframework.test.web.servlet.ResultActions createBuyer(String email,String verifiedToken,MockMultipartFile file,String payloadEmail) throws Exception {
    String datos="{\"email\":\""+payloadEmail+"\",\"password\":\"PasswordBuyer!2026\",\"verifiedEmailToken\":\""+
        verifiedToken+"\",\"nombreCompleto\":\"Comprador Ejemplo\",\"rfc\":\"GODE561231GR8\",\"curp\":\"GODE561231MDFRRN00\"}";
    return mvc.perform(multipart("/api/v1/onboarding/buyers").file(jsonPart(datos)).file(file));
  }
  private MockMultipartFile jsonPart(String datos) { return new MockMultipartFile("datos","datos.json","application/json",datos.getBytes(StandardCharsets.UTF_8)); }
  private MockMultipartFile file(String name,byte[] bytes) { return file(name,bytes,"application/pdf"); }
  private MockMultipartFile file(String name,byte[] bytes,String type) { return new MockMultipartFile("files",name,type,bytes); }
  private String token(String email) { return tokens.issue(email,JwtTokenService.EMAIL_VERIFIED,List.of(),600); }

  private void activateBuyer(String email,String rfc,String curp)throws Exception {
    String response=createBuyerWithIdentity(email,token(email),file("identity-"+email+".pdf",("%PDF-1.4\nidentity-"+email).getBytes(StandardCharsets.US_ASCII)),rfc,curp).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    String id=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).get("id").asText();
    mvc.perform(patch("/api/v1/reviews/applications/"+id+"/decision").header("If-Match","\"0\"")
        .header("Authorization",bearer("reviewer@example.com","CONTROLER")).contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"VERIFICAR\"}"))
        .andExpect(status().isOk());
    mvc.perform(multipart("/api/v1/onboarding/me/guarantee-deposits").file(new MockMultipartFile("comprobante","buyer-proof-"+email+".pdf","application/pdf",("%PDF-1.4\nbuyer-proof-"+email).getBytes(StandardCharsets.US_ASCII)))
        .param("claveRastreo","BUYER-TRACKING").header("Authorization",bearer(email,"COMPRADOR"))).andExpect(status().isAccepted());
    mvc.perform(patch("/api/v1/reviews/applications/"+id+"/deposit-reconciliation").header("Authorization",bearer("counter@example.com","CONTADOR")))
        .andExpect(status().isOk());
  }
}
