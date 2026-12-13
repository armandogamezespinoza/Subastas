package com.subasta.infrastructure.adapter.in.rest;

import com.subasta.application.service.OnboardingApplicationService;
import com.subasta.domain.model.OnboardingApplication;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {
  private final OnboardingApplicationService onboarding;
  public ReviewController(OnboardingApplicationService onboarding){this.onboarding=onboarding;}

  @GetMapping("/kpis") public ReviewKpis kpis(){
    List<OnboardingApplication> apps=onboarding.listReviews();
    return new ReviewKpis(apps.stream().filter(a->a.status()==OnboardingApplication.Status.ENVIADO||a.status()==OnboardingApplication.Status.EN_REVISION).count(),
        apps.stream().filter(a->a.status()==OnboardingApplication.Status.ACTIVO).count(),
        apps.stream().filter(a->a.status()==OnboardingApplication.Status.RECHAZADO).count());
  }
  @GetMapping("/applications") public CollectionPage<ReviewResponse> applications(@org.springframework.web.bind.annotation.RequestParam(defaultValue="1")int pageNumber,@org.springframework.web.bind.annotation.RequestParam(defaultValue="25")int pageSize){return CollectionPage.of(onboarding.listReviews().stream().map(ReviewResponse::from).toList(),pageNumber,pageSize,"/api/v1/reviews/applications");}
  @GetMapping("/applications/{applicationId}") public ResponseEntity<ReviewResponse> application(@PathVariable UUID applicationId){
    OnboardingApplication app=onboarding.getReview(applicationId); return ResponseEntity.ok().eTag(etag(app.version())).body(ReviewResponse.from(app));
  }
  @PatchMapping("/applications/{applicationId}/decision")
  public ResponseEntity<ReviewResponse> decision(@PathVariable UUID applicationId,@RequestHeader(HttpHeaders.IF_MATCH) String ifMatch,
      @RequestBody DecisionRequest request){
    OnboardingApplication app=onboarding.decide(applicationId,version(ifMatch),OnboardingApplication.Decision.valueOf(request.decision()));
    return ResponseEntity.ok().eTag(etag(app.version())).body(ReviewResponse.from(app));
  }
  @PatchMapping("/applications/{applicationId}/deposit-reconciliation")
  public ResponseEntity<ReviewResponse> reconcile(@PathVariable UUID applicationId){
    OnboardingApplication app=onboarding.reconcile(applicationId); return ResponseEntity.ok().eTag(etag(app.version())).body(ReviewResponse.from(app));
  }
  @PatchMapping("/documents/{documentId}/expiration")
  public ResponseEntity<Void> expiration(@PathVariable UUID documentId,@RequestBody ExpirationRequest request){onboarding.updateDocumentExpiration(documentId,request.expiration());return ResponseEntity.noContent().build();}
  @GetMapping("/documents/{documentId}/content")
  public ResponseEntity<byte[]> content(@PathVariable UUID documentId,Authentication auth){
    List<String> roles=auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).map(r->r.replaceFirst("^ROLE_","")).toList();
    var document=onboarding.readDocument(documentId,auth.getName(),roles);
    String disposition="inline; filename*=UTF-8''"+java.net.URLEncoder.encode(document.filename(),StandardCharsets.UTF_8).replace("+","%20");
    return ResponseEntity.ok().contentType(MediaType.parseMediaType(document.mediaType())).header(HttpHeaders.CONTENT_DISPOSITION,disposition).body(document.content());
  }
  private String etag(long version){return "\""+version+"\"";}
  private long version(String etag){try{return Long.parseLong(etag.replace("\"", "").trim());}catch(NumberFormatException e){throw new ApiException(HttpStatus.PRECONDITION_FAILED,"ETAG_INVALIDO","La cabecera If-Match no contiene una versión válida");}}
  public record DecisionRequest(String decision){}
  public record ExpirationRequest(LocalDate expiration){}
  public record ReviewKpis(long pending,long active,long rejected){}
  public record ReviewResponse(UUID id,UUID userId,String folio,String role,String status,String name,String rfc,String curp,String depositReference,String depositAmount,long version,boolean active){
    static ReviewResponse from(OnboardingApplication a){return new ReviewResponse(a.id(),a.userId(),a.folio(),a.role().name(),a.status().name(),a.legalName(),a.rfc().value(),a.curp().value(),a.depositReference(),a.depositAmount()==null?null:a.depositAmount().toPlainString(),a.version(),a.active());}
  }
}
