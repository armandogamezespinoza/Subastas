package com.subasta.infrastructure.adapter.in.rest;
import com.subasta.application.service.SettlementService;import com.subasta.infrastructure.adapter.out.persistence.entity.AwardEntity;import jakarta.validation.constraints.NotBlank;import java.io.IOException;import java.util.*;import org.springframework.http.*;import org.springframework.security.core.Authentication;import org.springframework.web.bind.annotation.*;import org.springframework.web.multipart.MultipartFile;
@RestController @RequestMapping("/api/v1")public class SettlementController{
 private final SettlementService service;public SettlementController(SettlementService s){service=s;}
 @GetMapping("/awards")public List<AwardView> awards(Authentication a){return service.awards(a.getName()).stream().map(AwardView::from).toList();}
 @GetMapping("/awards/{id}")public AwardView award(@PathVariable UUID id,Authentication a){return AwardView.from(service.award(id,a.getName()));}
 @PostMapping(value="/awards/{id}/no-lien-certificate",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)public AwardView noLien(@PathVariable UUID id,Authentication a,@RequestPart("file")MultipartFile f)throws IOException{return AwardView.from(service.noLien(id,a.getName(),f.getOriginalFilename(),f.getBytes()));}
 @PostMapping("/awards/{id}/reassignments")public ResponseEntity<AwardView> reassign(@PathVariable UUID id,Authentication auth,@RequestBody ReassignmentRequest request){return ResponseEntity.ok(AwardView.from(service.reassign(id,auth.getName(),request.reason())));}
 @PostMapping("/awards/{id}/payments")public Map<String,Object> pay(@PathVariable UUID id,Authentication a,@RequestHeader(value="Idempotency-Key",required=false)String key){return service.payment(id,a.getName(),key);}
 @GetMapping("/payments/{id}")public Map<String,Object> payment(@PathVariable UUID id,Authentication a){return service.payment(id,a.getName());}
 @PostMapping("/webhooks/payments/mercadopago")public ResponseEntity<Void> mp(@RequestHeader("X-Event-Id")String event,@RequestHeader("X-Signature")String signature,@RequestBody String body){service.webhook("MERCADOPAGO",event,signature,body);return ResponseEntity.accepted().build();}
 @PostMapping("/webhooks/payments/stp")public ResponseEntity<Void> stp(@RequestHeader("X-Event-Id")String event,@RequestHeader("X-Signature")String signature,@RequestBody String body){service.webhook("STP",event,signature,body);return ResponseEntity.accepted().build();}
 @GetMapping("/treasury/disbursements")public List<Map<String,Object>> disbursements(){return service.disbursements();}
 @GetMapping("/treasury/disbursements/{id}")public Map<String,Object> disbursement(@PathVariable UUID id,Authentication a){return service.disbursementDetails(id,a.getName());}
 @PostMapping(value="/treasury/disbursements/{id}/cfdi",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)public ResponseEntity<Void> cfdi(@PathVariable UUID id,Authentication a,@RequestPart("file")MultipartFile f)throws IOException{service.uploadCfdi(id,a.getName(),f.getOriginalFilename(),f.getBytes());return ResponseEntity.accepted().build();}
 @PostMapping("/treasury/disbursements/{id}/release")public ResponseEntity<Void> release(@PathVariable UUID id,@RequestHeader(value="Idempotency-Key",required=false)String key){service.release(id,key);return ResponseEntity.noContent().build();}
 @PostMapping("/treasury/disbursements/{id}/hold")public ResponseEntity<Void> hold(@PathVariable UUID id){service.hold(id);return ResponseEntity.noContent().build();}
 @GetMapping("/treasury/ledger")public List<Map<String,Object>> ledger(){return service.ledger();}
 @GetMapping("/deliveries/{awardId}")public Map<String,Object> delivery(@PathVariable UUID awardId,Authentication a){return service.delivery(awardId,a.getName());}
 @PostMapping("/deliveries/{awardId}/check-in")public Map<String,Object> checkIn(@PathVariable UUID awardId,Authentication a){return service.deliveryStep(awardId,a.getName(),false);}
 @PostMapping("/deliveries/{awardId}/handover")public Map<String,Object> handover(@PathVariable UUID awardId,Authentication a){return service.deliveryStep(awardId,a.getName(),true);}
 public record AwardView(UUID id,UUID lotId,UUID buyerId,UUID sellerId,java.math.BigDecimal hammerPrice,java.math.BigDecimal buyerTotal,java.math.BigDecimal sellerNet,String status){static AwardView from(AwardEntity a){return new AwardView(a.getId(),a.getLotId(),a.getBuyerId(),a.getSellerId(),a.getHammerPrice(),a.getBuyerTotal(),a.getSellerNet(),a.getStatus());}}
 public record ReassignmentRequest(String reason){}
}
