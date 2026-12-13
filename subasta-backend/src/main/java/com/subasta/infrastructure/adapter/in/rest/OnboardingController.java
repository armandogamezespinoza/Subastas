package com.subasta.infrastructure.adapter.in.rest;

import com.subasta.domain.enums.Role;
import com.subasta.domain.model.OnboardingApplication;
import com.subasta.application.service.OnboardingApplicationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/v1/onboarding")
public class OnboardingController {
  private final OnboardingApplicationService onboarding;
  public OnboardingController(OnboardingApplicationService onboarding){this.onboarding=onboarding;}

  @PostMapping(value="/buyers",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<ApplicationResponse> buyer(@Valid @RequestPart("datos") CreateRequest request,
      @RequestPart(value="files",required=false) List<MultipartFile> files) throws IOException {
    return created(onboarding.create(command(request),Role.COMPRADOR,uploads(files)));
  }
  @PostMapping(value="/sellers",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<ApplicationResponse> seller(@Valid @RequestPart("datos") CreateRequest request,
      @RequestPart(value="files",required=false) List<MultipartFile> files) throws IOException {
    return created(onboarding.create(command(request),Role.VENDEDOR,uploads(files)));
  }
  @PostMapping(value="/me/seller",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<ApplicationResponse> sellerUpgrade(Authentication auth,@Valid @RequestPart("datos") SellerUpgradeRequest request,
      @RequestPart(value="files",required=false) List<MultipartFile> files)throws IOException {
    return created(onboarding.createSellerUpgrade(auth.getName(),new OnboardingApplicationService.SellerUpgradeCommand(request.rfc(),request.clabe(),request.regimenFiscal()),uploads(files)));
  }
  @GetMapping("/me/seller") public ResponseEntity<ApplicationResponse> sellerProfile(Authentication auth){
    OnboardingApplication app=onboarding.getSellerProfile(auth.getName()); return ResponseEntity.ok().eTag("\""+app.version()+"\"").body(response(app));
  }
  @GetMapping("/me") public ResponseEntity<ApplicationResponse> me(Authentication auth){
    OnboardingApplication app=onboarding.getMine(auth.getName()); return ResponseEntity.ok().eTag("\""+app.version()+"\"").body(response(app));
  }
  @PutMapping("/me") public ResponseEntity<ApplicationResponse> update(Authentication auth,@Valid @RequestBody UpdateRequest request){
    OnboardingApplication app=onboarding.updateReturnedData(auth.getName(),request.nombreCompleto(),request.rfc(),request.curp(),request.clabe());
    return ResponseEntity.ok().eTag("\""+app.version()+"\"").body(response(app));
  }
  @PostMapping(value="/me/documents",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<ApplicationResponse> uploadDocument(Authentication auth,@RequestPart("file") MultipartFile file) throws IOException {
    onboarding.addDocument(auth.getName(),upload(file)); return ResponseEntity.status(HttpStatus.CREATED).body(response(onboarding.getMine(auth.getName())));
  }
  @PostMapping(value="/me/guarantee-deposits",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<ApplicationResponse> submitDeposit(Authentication auth,@RequestParam String claveRastreo,
      @RequestPart("comprobante") MultipartFile file)throws IOException{
    OnboardingApplication app=onboarding.submitDeposit(auth.getName(),claveRastreo,upload(file)); return ResponseEntity.accepted().eTag("\""+app.version()+"\"").body(response(app));
  }
  @PostMapping(value="/me/seller/guarantee-deposits",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<ApplicationResponse> submitSellerDeposit(Authentication auth,@RequestParam String claveRastreo,
      @RequestPart("comprobante") MultipartFile file)throws IOException {
    OnboardingApplication app=onboarding.submitSellerDeposit(auth.getName(),claveRastreo,upload(file)); return ResponseEntity.accepted().eTag("\""+app.version()+"\"").body(response(app));
  }
  @GetMapping("/validations/tax-id") public ValidationResponse validate(@RequestParam String type,@RequestParam String value){return new ValidationResponse(type,onboarding.validateTaxId(type,value));}

  private ResponseEntity<ApplicationResponse> created(OnboardingApplication app){
    return ResponseEntity.status(HttpStatus.CREATED).eTag("\""+app.version()+"\"").body(response(app));
  }
  private ApplicationResponse response(OnboardingApplication app){return ApplicationResponse.from(app,onboarding.speiInstructions(app));}
  private OnboardingApplicationService.CreateCommand command(CreateRequest r){return new OnboardingApplicationService.CreateCommand(r.email(),r.password(),r.verifiedEmailToken(),r.nombreCompleto(),r.rfc(),r.curp(),r.clabe(),r.regimenFiscal());}
  private List<OnboardingApplicationService.Upload> uploads(List<MultipartFile> files)throws IOException{return files==null?List.of():files.stream().map(f->{try{return upload(f);}catch(IOException e){throw new IllegalStateException("No fue posible leer el archivo",e);}}).toList();}
  private OnboardingApplicationService.Upload upload(MultipartFile f)throws IOException{
    if(f==null||f.isEmpty())throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"ARCHIVO_INVALIDO","El archivo está vacío");
    return new OnboardingApplicationService.Upload(f.getOriginalFilename(),f.getContentType(),f.getBytes());
  }
  public record CreateRequest(@Email @NotBlank String email,@Size(min=12) String password,@NotBlank String verifiedEmailToken,
      @NotBlank String nombreCompleto,@NotBlank String rfc,@NotBlank String curp,String clabe,String regimenFiscal){}
  public record SellerUpgradeRequest(@NotBlank String rfc,@NotBlank String clabe,@NotBlank String regimenFiscal){}
  public record UpdateRequest(@NotBlank String nombreCompleto,@NotBlank String rfc,@NotBlank String curp,String clabe){}
  public record ValidationResponse(String type,boolean valid){}
  public record ApplicationResponse(java.util.UUID id,java.util.UUID userId,String folio,String role,String status,
      String nombreCompleto,String rfc,String curp,String clabe,String depositReference,String depositAmount,long version,boolean active,
      String clabeDestino,java.math.BigDecimal montoMxn,String referenciaUnica,String regimenFiscal,boolean depositProofSubmitted){
    static ApplicationResponse from(OnboardingApplication a,OnboardingApplicationService.SpeiInstructions spei){return new ApplicationResponse(a.id(),a.userId(),a.folio(),a.role().name(),a.status().name(),a.legalName(),a.rfc().value(),a.curp().value(),a.clabe()==null?null:a.clabe().value(),a.depositReference(),a.depositAmount()==null?null:a.depositAmount().toPlainString(),a.version(),a.active(),spei==null?null:spei.clabeDestino(),spei==null?null:spei.montoMxn(),spei==null?null:spei.referenciaUnica(),a.regimenFiscal(),a.depositProofKey()!=null);}
  }
}
