package com.subasta.application.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.subasta.domain.enums.Role;
import com.subasta.domain.model.OnboardingApplication;
import com.subasta.domain.model.UserAccount;
import com.subasta.domain.port.out.StoragePort;
import com.subasta.domain.port.out.UserAccountRepositoryPort;
import com.subasta.domain.valueobject.Clabe;
import com.subasta.domain.valueobject.Curp;
import com.subasta.domain.valueobject.EmailAddress;
import com.subasta.domain.valueobject.Rfc;
import com.subasta.domain.valueobject.Sha256Hash;
import com.subasta.infrastructure.adapter.in.rest.ApiException;
import com.subasta.infrastructure.adapter.out.persistence.entity.OnboardingApplicationEntity;
import com.subasta.infrastructure.adapter.out.persistence.entity.OnboardingDocumentEntity;
import com.subasta.infrastructure.adapter.out.persistence.entity.OutboxEventEntity;
import com.subasta.infrastructure.adapter.out.persistence.entity.UserEntity;
import com.subasta.infrastructure.adapter.out.persistence.entity.VerifiedEmailTokenEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.OnboardingApplicationJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.OnboardingDocumentJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.OutboxEventJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.UserJpaRepository;
import com.subasta.infrastructure.adapter.out.persistence.repository.VerifiedEmailTokenJpaRepository;
import com.subasta.infrastructure.config.JwtTokenService;
import io.jsonwebtoken.Claims;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.security.SecureRandom;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OnboardingApplicationService {
  private final OnboardingApplicationJpaRepository applications;
  private final OnboardingDocumentJpaRepository documents;
  private final VerifiedEmailTokenJpaRepository verifiedTokens;
  private final UserJpaRepository users;
  private final UserAccountRepositoryPort userAccounts;
  private final OutboxEventJpaRepository outbox;
  private final StoragePort storage;
  private final JwtTokenService tokens;
  private final PasswordEncoder passwords;
  private final JdbcTemplate jdbc;
  private final ObjectMapper mapper;
  private final String configuredBankAccount;
  private final SecureRandom random = new SecureRandom();

  public OnboardingApplicationService(OnboardingApplicationJpaRepository applications, OnboardingDocumentJpaRepository documents,
      VerifiedEmailTokenJpaRepository verifiedTokens, UserJpaRepository users, UserAccountRepositoryPort userAccounts,
      OutboxEventJpaRepository outbox, StoragePort storage, JwtTokenService tokens, PasswordEncoder passwords,
      JdbcTemplate jdbc, ObjectMapper mapper, @Value("${SUBASTA_BANK_ACCOUNT:}") String configuredBankAccount) {
    this.applications=applications; this.documents=documents; this.verifiedTokens=verifiedTokens; this.users=users;
    this.userAccounts=userAccounts; this.outbox=outbox; this.storage=storage; this.tokens=tokens; this.passwords=passwords;
    this.jdbc=jdbc; this.mapper=mapper; this.configuredBankAccount=configuredBankAccount;
  }

  @Transactional
  public OnboardingApplication create(CreateCommand command, Role role, List<Upload> uploads) {
    if (uploads == null || uploads.isEmpty()) throw validation("Debes adjuntar al menos un documento KYC");
    Claims claims = verifiedClaims(command.verifiedEmailToken(), command.email());
    String email = new EmailAddress(command.email()).value();
    if (!email.equals(command.email())) throw forbidden("El correo del token debe coincidir exactamente con el correo del expediente");
    if (users.findByEmailIgnoreCase(email).isPresent()) throw conflict("El correo electrónico ya se encuentra registrado");
    Rfc rfc = new Rfc(command.rfc()); Curp curp = new Curp(command.curp());
    UUID userId = UUID.randomUUID();
    if (applications.existsByRfcAndUserIdNot(rfc.value(),userId)) throw conflict("El RFC ya se encuentra registrado");
    if (applications.existsByCurpAndUserIdNot(curp.value(),userId)) throw conflict("La CURP ya se encuentra registrada");
    Clabe clabe = role == Role.VENDEDOR ? new Clabe(command.clabe()) : null;
    String regimenFiscal = role == Role.VENDEDOR ? validateRegimenFiscal(command.regimenFiscal()) : null;
    String suffix = role == Role.COMPRADOR ? "CMP" : "VND";
    Long sequence = jdbc.queryForObject("select nextval('"+(role == Role.COMPRADOR ? "buyer_folio_seq" : "seller_folio_seq")+"')", Long.class);
    String folio = suffix + "-%04d".formatted(sequence);
    UserAccount user = UserAccount.registered(userId, new EmailAddress(email), passwords.encode(command.password()), role);
    userAccounts.save(user);
    OnboardingApplication application = role == Role.COMPRADOR
        ? OnboardingApplication.buyer(userId,folio,command.nombreCompleto(),rfc,curp)
        : OnboardingApplication.seller(userId,folio,command.nombreCompleto(),rfc,curp,clabe,regimenFiscal);
    OnboardingApplicationEntity entity = applications.save(OnboardingApplicationEntity.fromDomain(application));
    if (verifiedTokens.existsById(claims.getId())) throw conflict("El token de correo ya fue utilizado");
    verifiedTokens.save(new VerifiedEmailTokenEntity(claims.getId(), email, claims.getExpiration().toInstant()));
    List<String> storedKeys = new ArrayList<>();
    try {
      for (Upload upload : uploads) {
        StoragePort.StoredDocument stored = storage.store(userId, upload.filename(), upload.content(), upload.mediaType());
        if (documents.existsBySha256(stored.sha256().value())) {
          storage.delete(stored.key()); throw conflict("El documento ya fue cargado en este expediente");
        }
        documents.save(new OnboardingDocumentEntity(entity.getId(), upload.filename(), classifyDocument(upload.filename()), stored));
        storedKeys.add(stored.key());
      }
      return entity.toDomain();
    } catch (RuntimeException failure) {
      storedKeys.forEach(storage::delete);
      throw failure;
    }
  }

  @Transactional
  public OnboardingApplication createSellerUpgrade(String email, SellerUpgradeCommand command, List<Upload> uploads) {
    UserEntity user=users.findByEmailIgnoreCase(email).orElseThrow(()->notFound("No se encontró el usuario"));
    if(!"COMPRADOR".equals(user.getRole())||!user.isActive()) throw forbidden("Debes tener una cuenta de comprador activa para solicitar el perfil vendedor");
    OnboardingApplicationEntity buyerEntity=applications.findByUserIdAndRole(user.getId(),Role.COMPRADOR.name())
        .orElseThrow(()->notFound("No existe un expediente comprador asociado"));
    if(!"ACTIVO".equals(buyerEntity.getStatus())) throw forbidden("El expediente comprador debe estar activo para solicitar el perfil vendedor");
    if(applications.findByUserIdAndRole(user.getId(),Role.VENDEDOR.name()).isPresent()) throw conflict("Ya existe una solicitud de perfil vendedor para esta cuenta");
    if(uploads==null||uploads.isEmpty()) throw validation("Adjunta al menos un documento de soporte para el perfil vendedor");
    OnboardingApplication buyer=buyerEntity.toDomain();
    Rfc rfc=new Rfc(command.rfc()==null||command.rfc().isBlank()?buyer.rfc().value():command.rfc());
    if(applications.existsByRfcAndUserIdNot(rfc.value(),user.getId())) throw conflict("El RFC ya se encuentra registrado por otra cuenta");
    if(applications.existsByCurpAndUserIdNot(buyer.curp().value(),user.getId())) throw conflict("La CURP ya se encuentra registrada por otra cuenta");
    Clabe clabe=new Clabe(command.clabe());
    String regimenFiscal=validateRegimenFiscal(command.regimenFiscal());
    Long sequence=jdbc.queryForObject("select nextval('seller_folio_seq')",Long.class);
    String folio="VND-%04d".formatted(sequence);
    OnboardingApplication seller=OnboardingApplication.seller(user.getId(),folio,buyer.legalName(),rfc,buyer.curp(),clabe,regimenFiscal);
    seller.markUnderReview();
    OnboardingApplicationEntity sellerEntity=applications.saveAndFlush(OnboardingApplicationEntity.fromDomain(seller));
    List<String> storedKeys=new ArrayList<>();
    try {
      for(Upload upload:uploads) {
        StoragePort.StoredDocument stored=storage.store(user.getId(),upload.filename(),upload.content(),upload.mediaType());
        if(documents.existsBySha256(stored.sha256().value())) { storage.delete(stored.key()); throw conflict("El documento ya fue cargado previamente"); }
        documents.save(new OnboardingDocumentEntity(sellerEntity.getId(),upload.filename(),classifyDocument(upload.filename()),stored));
        storedKeys.add(stored.key());
      }
      return sellerEntity.toDomain();
    } catch(RuntimeException failure) { storedKeys.forEach(storage::delete); throw failure; }
  }

  @Transactional(readOnly=true)
  public OnboardingApplication getMine(String email) {
    UserEntity user = users.findByEmailIgnoreCase(email)
        .orElseThrow(() -> notFound("No se encontró el usuario"));
    return applications.findByUserIdAndRole(user.getId(),user.getRole()).map(OnboardingApplicationEntity::toDomain).orElseThrow(() -> notFound("No existe un expediente KYC asociado"));
  }

  @Transactional(readOnly=true)
  public OnboardingApplication getSellerProfile(String email) {
    UUID userId=users.findByEmailIgnoreCase(email).map(UserEntity::getId).orElseThrow(()->notFound("No se encontró el usuario"));
    return applications.findByUserIdAndRole(userId,Role.VENDEDOR.name()).map(OnboardingApplicationEntity::toDomain).orElseThrow(()->notFound("Aún no has solicitado un perfil vendedor"));
  }

  @Transactional
  public OnboardingApplication updateReturnedData(String email, String name, String rfcText, String curpText, String clabeText) {
    OnboardingApplicationEntity entity = findMine(email);
    OnboardingApplication app = entity.toDomain();
    app.updateReturnedData(name,new Rfc(rfcText),new Curp(curpText),app.role()==Role.VENDEDOR?new Clabe(clabeText):null);
    entity.update(app); var saved=applications.save(entity); applications.flush(); return saved.toDomain();
  }

  @Transactional
  public OnboardingApplication addDocument(String email, Upload upload) {
    OnboardingApplicationEntity entity=findMine(email); OnboardingApplication app=entity.toDomain();
    if(app.status()!=OnboardingApplication.Status.ENVIADO&&app.status()!=OnboardingApplication.Status.EN_REVISION&&app.status()!=OnboardingApplication.Status.DEVUELTO_DATOS_FALTANTES)
      throw forbidden("El expediente no admite carga de documentos en su estado actual");
    if(upload==null||upload.filename()==null||upload.filename().isBlank()) throw validation("El documento es obligatorio");
    StoragePort.StoredDocument stored=storage.store(app.userId(),upload.filename(),upload.content(),upload.mediaType());
    try {
      if(documents.existsBySha256(stored.sha256().value())) throw conflict("El documento ya fue cargado en este expediente");
      documents.save(new OnboardingDocumentEntity(entity.getId(),upload.filename(),classifyDocument(upload.filename()),stored));
      return app;
    } catch(RuntimeException failure) { storage.delete(stored.key()); throw failure; }
  }

  @Transactional
  public OnboardingApplication submitDeposit(String email, String tracking, Upload proof) {
    return submitDeposit(email,tracking,proof,null);
  }

  @Transactional
  public OnboardingApplication submitSellerDeposit(String email,String tracking,Upload proof) {
    return submitDeposit(email,tracking,proof,Role.VENDEDOR);
  }

  private OnboardingApplication submitDeposit(String email,String tracking,Upload proof,Role requestedRole) {
    OnboardingApplicationEntity entity=requestedRole==null?findMine(email):findMine(email,requestedRole); OnboardingApplication app=entity.toDomain();
    StoragePort.StoredDocument stored=storage.store(app.userId(),proof.filename(),proof.content(),proof.mediaType());
    try {
      if(documents.existsBySha256(stored.sha256().value())) throw conflict("El comprobante ya fue cargado");
      app.submitDepositProof(stored.key(),tracking);
      documents.save(new OnboardingDocumentEntity(entity.getId(),proof.filename(),"COMPROBANTE_DEPOSITO",stored));
      entity.update(app); var saved=applications.save(entity); applications.flush(); return saved.toDomain();
    } catch(RuntimeException failure) { storage.delete(stored.key()); throw failure; }
  }

  @Transactional(readOnly=true)
  public List<OnboardingApplication> listReviews() { return applications.findAll().stream().map(OnboardingApplicationEntity::toDomain).toList(); }
  @Transactional(readOnly=true)
  public OnboardingApplication getReview(UUID id) { return applications.findById(id).map(OnboardingApplicationEntity::toDomain).orElseThrow(()->notFound("No se encontró el expediente")); }

  @Transactional(readOnly=true)
  public String getReviewEmail(UUID applicationId) {
    OnboardingApplicationEntity app=applications.findById(applicationId).orElseThrow(()->notFound("No se encontró el expediente"));
    return users.findById(app.getUserId()).map(UserEntity::getEmail).orElseThrow(()->notFound("No se encontró el titular del expediente"));
  }

  @Transactional(readOnly=true)
  public List<DocumentSummary> getReviewDocuments(UUID applicationId) {
    if (!applications.existsById(applicationId)) throw notFound("No se encontró el expediente");
    return documents.findByApplicationIdOrderByCreatedAtAsc(applicationId).stream()
        .map(doc -> new DocumentSummary(doc.getId(),doc.getDocumentType(),doc.getOriginalFilename(),doc.getSha256(),doc.getExpiresAt()))
        .toList();
  }

  @Transactional(readOnly=true)
  public SpeiInstructions speiInstructions(OnboardingApplication app) {
    boolean depositApproved=app.status()==OnboardingApplication.Status.APROBADO||app.status()==OnboardingApplication.Status.VERIFICADO;
    if (!depositApproved||app.active()||app.depositReference()==null||app.depositAmount()==null) return null;
    List<String> configured=jdbc.queryForList("select setting_value from system_setting where setting_key=?",String.class,"SUBASTA_BANK_ACCOUNT");
    String destination=configured.isEmpty()||configured.getFirst().isBlank()?configuredBankAccount:configured.getFirst();
    if (destination==null||destination.isBlank()) return new SpeiInstructions(null,app.depositAmount(),app.depositReference());
    try { destination=new Clabe(destination).value(); }
    catch (IllegalArgumentException invalid) { throw new IllegalStateException("SUBASTA_BANK_ACCOUNT debe contener una CLABE válida",invalid); }
    return new SpeiInstructions(destination,app.depositAmount(),app.depositReference());
  }

  @Transactional
  public OnboardingApplication decide(UUID id,long version,OnboardingApplication.Decision decision,String reviewerEmail,String reason) {
    if ((decision==OnboardingApplication.Decision.DEVOLVER||decision==OnboardingApplication.Decision.RECHAZAR)
        && (reason==null||reason.isBlank())) throw validation("Escribe el motivo para devolver o rechazar el expediente");
    if (reason!=null&&reason.length()>1000) throw validation("El motivo no puede superar 1000 caracteres");
    OnboardingApplicationEntity entity=applications.findById(id).orElseThrow(()->notFound("No se encontró el expediente"));
    OnboardingApplication app=entity.toDomain();
    try { app.decide(version,decision,"%06d".formatted(random.nextInt(1_000_000))); }
    catch(IllegalStateException rule) { throw stateConflict(rule); }
    entity.update(app); OnboardingApplicationEntity savedEntity=applications.save(entity); applications.flush(); OnboardingApplication saved=savedEntity.toDomain();
    jdbc.update("insert into review_decision_audit(id,application_id,reviewer_email,decision,reason,resulting_version,created_at) values(?,?,?,?,?,?,?)",
        UUID.randomUUID(),id,reviewerEmail,decision.name(),reason,saved.version(),Timestamp.from(Instant.now()));
    UserEntity applicant=users.findById(saved.userId()).orElseThrow(()->notFound("No se encontró el titular del expediente"));
    Map<String,Object> decisionPayload=new java.util.LinkedHashMap<>();
    decisionPayload.put("to",applicant.getEmail());
    decisionPayload.put("folio",saved.folio());
    decisionPayload.put("legalName",saved.legalName());
    decisionPayload.put("role",saved.role().name());
    decisionPayload.put("decision",switch(decision) {
      case APROBAR -> "APROBADO";
      case VERIFICAR -> "VERIFICADO";
      case DEVOLVER -> "DEVUELTO_POR_DATOS_FALTANTES";
      case RECHAZAR -> "RECHAZADO";
    });
    decisionPayload.put("reason",reason==null?"":reason);
    if(decision==OnboardingApplication.Decision.APROBAR||decision==OnboardingApplication.Decision.VERIFICAR) {
      decisionPayload.put("depositReference",saved.depositReference());
      decisionPayload.put("depositAmount",saved.depositAmount().toPlainString());
    }
    try { outbox.save(new OutboxEventEntity("APPLICATION_DECISION",mapper.writeValueAsString(decisionPayload),Instant.now())); }
    catch(JsonProcessingException e) { throw new IllegalStateException("No fue posible encolar el aviso del dictamen",e); }
    if(saved.depositReference()!=null) {
      try {
        String payload=mapper.writeValueAsString(Map.of("to",applicant.getEmail(),"reference",saved.depositReference(),"amount",saved.depositAmount().toPlainString(),"folio",saved.folio()));
        outbox.save(new OutboxEventEntity("DEPOSIT_INSTRUCTIONS",payload,Instant.now()));
      } catch(Exception e) { throw new IllegalStateException("No fue posible encolar las instrucciones de depósito",e); }
    }
    return saved;
  }

  @Transactional
  public OnboardingApplication reconcile(UUID id) {
    return reconcile(id, null);
  }

  @Transactional
  public OnboardingApplication reconcile(UUID id, Long expectedVersion) {
    OnboardingApplicationEntity entity=applications.findById(id).orElseThrow(()->notFound("No se encontró el expediente"));
    OnboardingApplication app=entity.toDomain();
    try { app.reconcileDeposit(expectedVersion == null ? app.version() : expectedVersion); }
    catch(IllegalStateException rule) { throw stateConflict(rule); }
    entity.update(app); OnboardingApplicationEntity savedEntity=applications.save(entity); applications.flush(); OnboardingApplication saved=savedEntity.toDomain();
    users.findById(saved.userId()).orElseThrow(()->notFound("No se encontró el titular del expediente")).activateOnboarding();
    return saved;
  }

  @Transactional(readOnly=true)
  public DocumentContent readDocument(UUID documentId,String requesterEmail,List<String> roles) {
    OnboardingDocumentEntity doc=documents.findById(documentId).orElseThrow(()->notFound("No se encontró el documento"));
    OnboardingApplicationEntity app=applications.findById(doc.getApplicationId()).orElseThrow(()->notFound("No se encontró el expediente"));
    boolean staff=roles.stream().anyMatch(r->List.of("CONTROLER","MODERADOR","ADMINISTRADOR").contains(r));
    UUID requester=users.findByEmailIgnoreCase(requesterEmail).map(UserEntity::getId).orElse(null);
    if(!staff&&!app.getUserId().equals(requester)) throw forbidden("No tienes permiso para consultar este documento");
    return new DocumentContent(doc.getOriginalFilename(),doc.getMediaType(),storage.read(doc.getStorageKey()));
  }
  @Transactional(readOnly=true) public boolean isOnboardingDocument(UUID id){return documents.existsById(id);}

  @Transactional
  public void updateDocumentExpiration(UUID documentId,java.time.LocalDate expiration) {
    OnboardingDocumentEntity doc=documents.findById(documentId).orElseThrow(()->notFound("No se encontró el documento"));
    doc.setExpiresAt(expiration); documents.save(doc);
  }

  @Transactional(readOnly=true)
  public boolean validateTaxId(String type,String value) {
    return switch(type) {
      case "RFC" -> { Rfc rfc=new Rfc(value); yield !applications.existsByRfc(rfc.value()); }
      case "CURP" -> { Curp curp=new Curp(value); yield !applications.existsByCurp(curp.value()); }
      case "CLABE" -> { Clabe clabe=new Clabe(value); yield !applications.existsByClabe(clabe.value()); }
      default -> throw validation("El tipo debe ser RFC, CURP o CLABE");
    };
  }

  private Claims verifiedClaims(String token,String expectedEmail) {
    try {
      Claims claims=tokens.parse(token);
      if(!JwtTokenService.EMAIL_VERIFIED.equals(claims.get("type",String.class)) || !expectedEmail.equals(claims.getSubject())) throw forbidden("El token de correo no coincide con el expediente");
      if(claims.getId()==null || verifiedTokens.existsById(claims.getId())) throw conflict("El token de correo ya fue utilizado");
      return claims;
    } catch(ApiException e) { throw e; }
    catch(RuntimeException invalid) { throw forbidden("El token de correo no es válido o expiró"); }
  }
  private OnboardingApplicationEntity findMine(String email) {
    UserEntity user=users.findByEmailIgnoreCase(email).orElseThrow(()->notFound("No se encontró el usuario"));
    return findMine(email,Role.valueOf(user.getRole()));
  }
  private OnboardingApplicationEntity findMine(String email,Role role) {
    UUID userId=users.findByEmailIgnoreCase(email).map(UserEntity::getId).orElseThrow(()->notFound("No se encontró el usuario"));
    return applications.findByUserIdAndRole(userId,role.name()).orElseThrow(()->notFound("No existe un expediente KYC asociado"));
  }
  private String validateRegimenFiscal(String value) {
    if(value==null||!List.of("601","603","605","606","612","626").contains(value)) throw validation("Selecciona un régimen fiscal válido");
    return value;
  }
  private ApiException stateConflict(IllegalStateException rule) {
    String message = rule.getMessage() == null ? "Conflicto de estado" : rule.getMessage();
    if (message.contains("ETag")) {
      return new ApiException(HttpStatus.PRECONDITION_FAILED, "ETAG_DESACTUALIZADO", message);
    }
    return conflict(message);
  }
  private ApiException validation(String m){return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"REGLA_DE_NEGOCIO",m);}
  private ApiException conflict(String m){return new ApiException(HttpStatus.CONFLICT,"CONFLICTO",m);}
  private ApiException forbidden(String m){return new ApiException(HttpStatus.FORBIDDEN,"ACCESO_DENEGADO",m);}
  private ApiException notFound(String m){return new ApiException(HttpStatus.NOT_FOUND,"NO_ENCONTRADO",m);}
  public record CreateCommand(String email,String password,String verifiedEmailToken,String nombreCompleto,String rfc,String curp,String clabe,String regimenFiscal){}
  public record SellerUpgradeCommand(String rfc,String clabe,String regimenFiscal){}
  public record Upload(String filename,String mediaType,byte[] content){}
  public record DocumentContent(String filename,String mediaType,byte[] content){}
  public record DocumentSummary(UUID id,String tipoDocumento,String nombreArchivo,String sha256Hash,java.time.LocalDate fechaExpiracion){}
  public record SpeiInstructions(String clabeDestino,java.math.BigDecimal montoMxn,String referenciaUnica){}
  private String classifyDocument(String filename) {
    String name=filename==null?"":filename.toUpperCase(java.util.Locale.ROOT);
    if (name.startsWith("ID.")||name.contains("INE")||name.contains("IDENTIFICACION")||name.contains("IDENTIFICACIÓN")) return "IDENTIFICACION";
    if (name.contains("DOMICILIO")||name.contains("DIRECCION")||name.contains("DIRECCIÓN")) return "COMPROBANTE_DOMICILIO";
    if (name.contains("RFC")||name.contains("FISCAL")) return "CONSTANCIA_FISCAL";
    if (name.contains("ESTADO_CUENTA")||name.contains("ESTADO-CUENTA")||name.contains("BANCARIO")) return "ESTADO_CUENTA";
    return "DOCUMENTO_KYC";
  }
}
