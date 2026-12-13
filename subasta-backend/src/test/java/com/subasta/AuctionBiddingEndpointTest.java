package com.subasta;
import com.subasta.infrastructure.adapter.out.persistence.entity.*;import com.subasta.infrastructure.adapter.out.persistence.repository.*;import com.subasta.infrastructure.config.JwtTokenService;import java.math.BigDecimal;import java.time.*;import java.util.*;import org.junit.jupiter.api.*;import org.springframework.beans.factory.annotation.Autowired;import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;import org.springframework.boot.test.context.SpringBootTest;import org.springframework.http.MediaType;import org.springframework.test.web.servlet.MockMvc;import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest @AutoConfigureMockMvc class AuctionBiddingEndpointTest{
 @Autowired MockMvc mvc;@Autowired JwtTokenService tokens;@Autowired UserJpaRepository users;@Autowired VehicleUnitJpaRepository units;@Autowired AuctionJpaRepository auctions;@Autowired AuctionLotJpaRepository lots;@Autowired BidJpaRepository bids;@Autowired com.subasta.infrastructure.adapter.out.persistence.repository.AwardJpaRepository awards;@Autowired VehicleDocumentJpaRepository vehicleDocuments;@Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;@Autowired com.subasta.domain.port.out.StoragePort storage;
 @BeforeEach void clear(){jdbc.update("delete from award_reassignment");jdbc.update("delete from treasury_ledger");jdbc.update("delete from disbursement");jdbc.update("delete from webhook_event");jdbc.update("delete from payment");jdbc.update("delete from delivery");awards.deleteAll();bids.deleteAll();lots.deleteAll();auctions.deleteAll();vehicleDocuments.deleteAll();units.deleteAll();users.deleteAll();}
 @Test void reviewUnitIncludesDocumentMetadataAndUsesStaffOnlyContentAccess()throws Exception{
  var seller=users.save(new UserEntity("seller@example.com","hash","VENDEDOR",Instant.now()));var unit=units.save(VehicleUnitEntity.create(seller.getId(),"1HGCM82633A004352","Honda"));byte[] pdf="%PDF-1.4\ninvoice".getBytes(java.nio.charset.StandardCharsets.US_ASCII);var stored=storage.store(seller.getId(),"invoice.pdf",pdf,"application/pdf");var doc=vehicleDocuments.save(new VehicleDocumentEntity(unit.getId(),"FACTURA",null,"invoice.pdf",stored));
  mvc.perform(get("/api/v1/reviews/units/"+unit.getId()).header("Authorization",bearer("reviewer@example.com","CONTROLER"))).andExpect(status().isOk()).andExpect(jsonPath("$.documents[0].id").value(doc.getId().toString())).andExpect(jsonPath("$.documents[0].tipoDocumento").value("FACTURA")).andExpect(jsonPath("$.documents[0].sha256Hash").value(stored.sha256().value()));
  mvc.perform(get("/api/v1/reviews/documents/"+doc.getId()+"/content").header("Authorization",bearer("reviewer@example.com","CONTROLER"))).andExpect(status().isOk()).andExpect(content().bytes(pdf));
  mvc.perform(get("/api/v1/reviews/documents/"+doc.getId()+"/content").header("Authorization",bearer("buyer@example.com","COMPRADOR"))).andExpect(status().isForbidden());
 }
 @Test void publicLotDetailListsFourteenOrderedPhotoSlotsAndOnlyServesUploadedImages()throws Exception{
  var seller=users.save(new UserEntity("seller@example.com","hash","VENDEDOR",Instant.now()));var unit=VehicleUnitEntity.create(seller.getId(),"1HGCM82633A004352","Honda");
  var image=new java.awt.image.BufferedImage(1,1,java.awt.image.BufferedImage.TYPE_INT_RGB);var bytes=new java.io.ByteArrayOutputStream();javax.imageio.ImageIO.write(image,"jpg",bytes);
  var stored=storage.store(seller.getId(),"front.jpg",bytes.toByteArray(),"image/*");unit.invoice(stored.key());for(var slot:com.subasta.domain.enums.PhotoSlot.values())unit.photo(slot,stored.key());unit.submit();unit.decide(true);units.save(unit);
  var auction=auctions.save(AuctionEntity.create("Galería pública",Instant.now().minusSeconds(60),Instant.now().plusSeconds(3600)));
  var lot=lots.save(AuctionLotEntity.create(auction.getId(),unit.getId(),new BigDecimal("1000"),new BigDecimal("100"),Instant.now().plusSeconds(1800),120,120));
  mvc.perform(get("/api/v1/lots/"+lot.getId())).andExpect(status().isOk()).andExpect(jsonPath("$.photos.length()").value(14))
      .andExpect(jsonPath("$.photos[0].slot").value("FRENTE")).andExpect(jsonPath("$.photos[0].url").value("/api/v1/lots/"+lot.getId()+"/photos/FRENTE"))
      .andExpect(jsonPath("$.photos[1].slot").value("TRASERA")).andExpect(jsonPath("$.photos[1].url").value("/api/v1/lots/"+lot.getId()+"/photos/TRASERA"));
  mvc.perform(get("/api/v1/lots/"+lot.getId()+"/photos/FRENTE")).andExpect(status().isOk()).andExpect(content().contentType("image/jpeg")).andExpect(content().bytes(bytes.toByteArray()));
  mvc.perform(get("/api/v1/lots/"+lot.getId()+"/photos/TRASERA")).andExpect(status().isOk()).andExpect(content().contentType("image/jpeg"));
 }
 @Test void enforcesActiveApprovedInventoryAndSupportsIdempotentBidsAntiSnipingAndAppendOnlyVoid()throws Exception{
  var seller=new UserEntity("seller@example.com","hash","VENDEDOR",Instant.now());seller.activateOnboarding();users.save(seller);
  users.save(new UserEntity("operator@example.com","hash","OPERADOR_SUBASTA",Instant.now()));
  var unit=units.save(VehicleUnitEntity.create(seller.getId(),"1HGCM82633A004352","Honda"));jdbc.update("update vehicle_unit set status='APROBADO' where id=?",unit.getId());
  var start=Instant.now().minusSeconds(1);var close=Instant.now().plusSeconds(30);
  var auction=mvc.perform(post("/api/v1/auctions").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Subasta semanal\",\"startsAt\":\""+start+"\",\"closesAt\":\""+close+"\"}").header("Authorization",bearer("operator@example.com","OPERADOR_SUBASTA"))).andExpect(status().isCreated()).andReturn();
  String auctionId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(auction.getResponse().getContentAsString()).get("id").asText();
  mvc.perform(get("/api/v1/auctions?pageNumber=1&pageSize=10")).andExpect(status().isOk()).andExpect(jsonPath("$.entities.length()").value(1)).andExpect(jsonPath("$.pageCount").value(1));
  var lotResponse=mvc.perform(post("/api/v1/auctions/"+auctionId+"/lots").header("Authorization",bearer("operator@example.com","OPERADOR_SUBASTA")).contentType(MediaType.APPLICATION_JSON).content("{\"unitId\":\""+unit.getId()+"\",\"startingPrice\":1000,\"minimumIncrement\":100,\"closesAt\":\""+Instant.now().plusSeconds(5)+"\",\"extensionWindowSeconds\":60,\"extensionDurationSeconds\":120}")).andExpect(status().isCreated()).andReturn();
  String lotId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(lotResponse.getResponse().getContentAsString()).get("id").asText();
  mvc.perform(post("/api/v1/auctions/"+auctionId+"/transitions").header("Authorization",bearer("operator@example.com","OPERADOR_SUBASTA")).contentType(MediaType.APPLICATION_JSON).content("{\"transition\":\"START\"}")).andExpect(jsonPath("$.status").value("EN_CURSO"));
  var buyer=new UserEntity("buyer@example.com","hash","COMPRADOR",Instant.now());buyer.activateOnboarding();users.save(buyer);
  String token=bearer("buyer@example.com","COMPRADOR");
  mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",token).contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1000}")).andExpect(status().isBadRequest());
  var first=mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",token).header("Idempotency-Key","e4d7a840-4cc0-4ca0-868a-dff20e066501").contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1000}")).andExpect(status().isCreated()).andExpect(jsonPath("$.amount").value(1000)).andReturn();
  var repeated=mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",token).header("Idempotency-Key","e4d7a840-4cc0-4ca0-868a-dff20e066501").contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1000}")).andExpect(status().isCreated()).andReturn();
  Assertions.assertEquals(new com.fasterxml.jackson.databind.ObjectMapper().readTree(first.getResponse().getContentAsString()).get("id"),new com.fasterxml.jackson.databind.ObjectMapper().readTree(repeated.getResponse().getContentAsString()).get("id"));
  Assertions.assertTrue(lots.findById(UUID.fromString(lotId)).orElseThrow().getClosesAt().isAfter(Instant.now().plusSeconds(30)));
  mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",token).header("Idempotency-Key","e4d7a840-4cc0-4ca0-868a-dff20e066502").contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1050}")).andExpect(status().isUnprocessableEntity());
  mvc.perform(post("/api/v1/lots/"+lotId+"/bids/"+new com.fasterxml.jackson.databind.ObjectMapper().readTree(first.getResponse().getContentAsString()).get("id").asText()+"/void").header("Authorization",bearer("operator@example.com","OPERADOR_SUBASTA")).contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"Error operativo\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.voided").value(true));
  Assertions.assertEquals(1,bids.count());
  mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",token).header("Idempotency-Key","e4d7a840-4cc0-4ca0-868a-dff20e066503").contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1000}")).andExpect(status().isCreated());
  var secondBuyer=new UserEntity("buyer2@example.com","hash","COMPRADOR",Instant.now());secondBuyer.activateOnboarding();users.save(secondBuyer);
  mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",bearer("buyer2@example.com","COMPRADOR")).header("Idempotency-Key","e4d7a840-4cc0-4ca0-868a-dff20e066504").contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1100}")).andExpect(status().isCreated());
  var gate=new java.util.concurrent.CountDownLatch(1);var pool=java.util.concurrent.Executors.newFixedThreadPool(2);
  try {
   var concurrent=java.util.List.of(
    pool.submit(()->placeAtGate(gate,lotId,"buyer@example.com","e4d7a840-4cc0-4ca0-868a-dff20e066505")),
    pool.submit(()->placeAtGate(gate,lotId,"buyer2@example.com","e4d7a840-4cc0-4ca0-868a-dff20e066506")));
   gate.countDown();var codes=concurrent.stream().map(f->{try{return f.get();}catch(Exception e){throw new RuntimeException(e);}}).sorted().toList();
   Assertions.assertEquals(java.util.List.of(201,422),codes,"Una sola puja puede ganar el mismo monto concurrente");
   Assertions.assertEquals(4,bids.count());
  } finally {pool.shutdownNow();}
  mvc.perform(post("/api/v1/auctions/"+auctionId+"/transitions").header("Authorization",bearer("operator@example.com","OPERADOR_SUBASTA")).contentType(MediaType.APPLICATION_JSON).content("{\"transition\":\"CLOSE\"}")).andExpect(jsonPath("$.status").value("FINALIZADA"));
  var originalAward=awards.findAll().getFirst();Assertions.assertEquals(new BigDecimal("1269.60"),originalAward.getBuyerTotal());Assertions.assertEquals(new BigDecimal("1140.00"),originalAward.getSellerNet());
  var reassigned=mvc.perform(post("/api/v1/awards/"+originalAward.getId()+"/reassignments").header("Authorization",bearer("operator@example.com","OPERADOR_SUBASTA")).contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"El comprador ganador no completó el pago\"}")).andExpect(status().isOk()).andReturn();
  var mapper=new com.fasterxml.jackson.databind.ObjectMapper();String awardId=mapper.readTree(reassigned.getResponse().getContentAsString()).get("id").asText();var award=awards.findById(UUID.fromString(awardId)).orElseThrow();Assertions.assertEquals("REASIGNADA",awards.findById(originalAward.getId()).orElseThrow().getStatus());Assertions.assertEquals(1,jdbc.queryForObject("select count(*) from award_reassignment",Integer.class));Assertions.assertEquals(new BigDecimal("1163.80"),award.getBuyerTotal());Assertions.assertEquals(new BigDecimal("1045.00"),award.getSellerNet());
  var replacementBuyer=users.findById(award.getBuyerId()).orElseThrow();var payment=mvc.perform(post("/api/v1/awards/"+award.getId()+"/payments").header("Authorization",bearer(replacementBuyer.getEmail(),"COMPRADOR")).header("Idempotency-Key","6632941e-225d-4da0-b631-c6795bc3f711")).andExpect(status().isOk()).andReturn();String paymentId=new com.fasterxml.jackson.databind.ObjectMapper().readTree(payment.getResponse().getContentAsString()).get("id").asText();
  String body="{\"paymentId\":\""+paymentId+"\",\"status\":\"approved\"}";String signature=hmac(body);
  mvc.perform(post("/api/v1/webhooks/payments/mercadopago").header("X-Event-Id","event-0001").header("X-Signature",signature).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isAccepted());
  mvc.perform(post("/api/v1/webhooks/payments/mercadopago").header("X-Event-Id","event-0001").header("X-Signature",signature).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isAccepted());
  Assertions.assertEquals(1,jdbc.queryForObject("select count(*) from disbursement where status='PENDIENTE_CFDI_VENDEDOR'",Integer.class));Assertions.assertEquals(3,jdbc.queryForObject("select count(*) from treasury_ledger",Integer.class));
  String disbursementId=jdbc.queryForObject("select id from disbursement",String.class);
  mvc.perform(post("/api/v1/treasury/disbursements/"+disbursementId+"/release").header("Authorization",bearer("accountant@example.com","CONTADOR")).header("Idempotency-Key","aacc727e-567a-4e3e-b086-fba1019bf156")).andExpect(status().isConflict());
  mvc.perform(multipart("/api/v1/treasury/disbursements/"+disbursementId+"/cfdi").file(new org.springframework.mock.web.MockMultipartFile("file","invoice.pdf","application/pdf","%PDF-1.4\ncfdi".getBytes(java.nio.charset.StandardCharsets.US_ASCII))).header("Authorization",bearer("seller@example.com","VENDEDOR"))).andExpect(status().isAccepted());
  mvc.perform(post("/api/v1/treasury/disbursements/"+disbursementId+"/release").header("Authorization",bearer("accountant@example.com","CONTADOR")).header("Idempotency-Key","aacc727e-567a-4e3e-b086-fba1019bf156")).andExpect(status().isNoContent());
  var custodian=new UserEntity("custodian@example.com","hash","RESGUARDO",Instant.now());users.save(custodian);
  mvc.perform(post("/api/v1/deliveries/"+award.getId()+"/check-in").header("Authorization",bearer("custodian@example.com","RESGUARDO"))).andExpect(jsonPath("$.status").value("CHECK_IN"));
  mvc.perform(post("/api/v1/deliveries/"+award.getId()+"/handover").header("Authorization",bearer("custodian@example.com","RESGUARDO"))).andExpect(jsonPath("$.status").value("ENTREGADO"));
  Assertions.assertEquals(4,jdbc.queryForObject("select count(*) from treasury_ledger",Integer.class));
 }
 private String bearer(String email,String role){return "Bearer "+tokens.issue(email,JwtTokenService.ACCESS_TOKEN,List.of(role),600);}
 private int placeAtGate(java.util.concurrent.CountDownLatch gate,String lotId,String email,String key){try{gate.await();return mvc.perform(post("/api/v1/lots/"+lotId+"/bids").header("Authorization",bearer(email,"COMPRADOR")).header("Idempotency-Key",key).contentType(MediaType.APPLICATION_JSON).content("{\"amount\":1200}")).andReturn().getResponse().getStatus();}catch(Exception e){throw new RuntimeException(e);}}
 private String hmac(String body)throws Exception{var mac=javax.crypto.Mac.getInstance("HmacSHA256");mac.init(new javax.crypto.spec.SecretKeySpec("test-webhook-secret-0123456789012345".getBytes(java.nio.charset.StandardCharsets.UTF_8),"HmacSHA256"));return java.util.HexFormat.of().formatHex(mac.doFinal(body.getBytes(java.nio.charset.StandardCharsets.UTF_8)));}
}
