package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.enums.Role;
import com.subasta.domain.model.OnboardingApplication;
import com.subasta.domain.valueobject.Clabe;
import com.subasta.domain.valueobject.Curp;
import com.subasta.domain.valueobject.Rfc;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "onboarding_application", uniqueConstraints = @UniqueConstraint(name="onboarding_application_role_curp_key", columnNames={"role","curp"}))
public class OnboardingApplicationEntity {
  @Id private UUID id;
  @Column(name="user_id", nullable=false) private UUID userId;
  @Column(nullable=false, unique=true, length=24) private String folio;
  @Column(nullable=false, length=16) private String role;
  @Column(name="legal_name", nullable=false, length=200) private String legalName;
  @Column(nullable=false, length=13) private String rfc;
  @Column(nullable=false, length=18) private String curp;
  @Column(length=18) private String clabe;
  @Column(name="regimen_fiscal",length=3) private String regimenFiscal;
  @Column(nullable=false, length=40) private String status;
  @Version @Column(nullable=false) private long version;
  @Column(name="deposit_reference", unique=true, length=32) private String depositReference;
  @Column(name="deposit_amount", precision=12, scale=2) private BigDecimal depositAmount;
  @Column(name="deposit_proof_key", length=512) private String depositProofKey;
  @Column(name="tracking_key", length=128) private String trackingKey;
  @Column(nullable=false) private boolean active;
  @Column(name="created_at", nullable=false) private Instant createdAt;
  protected OnboardingApplicationEntity() {}
  public static OnboardingApplicationEntity fromDomain(OnboardingApplication app) {
    var entity=new OnboardingApplicationEntity(); entity.id=app.id(); entity.userId=app.userId(); entity.folio=app.folio();
    entity.role=app.role().name(); entity.legalName=app.legalName(); entity.rfc=app.rfc().value(); entity.curp=app.curp().value();
    entity.clabe=app.clabe()==null?null:app.clabe().value(); entity.regimenFiscal=app.regimenFiscal(); entity.status=app.status().name(); entity.version=app.version();
    entity.depositReference=app.depositReference(); entity.depositAmount=app.depositAmount(); entity.depositProofKey=app.depositProofKey();
    entity.trackingKey=app.trackingKey(); entity.active=app.active(); entity.createdAt=Instant.now(); return entity;
  }
  public void update(OnboardingApplication app) {
    role=app.role().name(); legalName=app.legalName(); rfc=app.rfc().value(); curp=app.curp().value(); clabe=app.clabe()==null?null:app.clabe().value(); regimenFiscal=app.regimenFiscal();
    status=app.status().name(); depositReference=app.depositReference(); depositAmount=app.depositAmount();
    depositProofKey=app.depositProofKey(); trackingKey=app.trackingKey(); active=app.active();
  }
  public UUID getId(){return id;}
  public UUID getUserId(){return userId;}
  public String getStatus(){return status;}
  public OnboardingApplication toDomain() {
    OnboardingApplication.Status parsedStatus;
    try { parsedStatus=OnboardingApplication.Status.valueOf(status); }
    catch(IllegalArgumentException e){throw new IllegalStateException("El estado del expediente almacenado no es válido");}
    Role parsedRole;
    try { parsedRole=Role.valueOf(role); }
    catch(IllegalArgumentException e){throw new IllegalStateException("El rol del expediente almacenado no es válido");}
    return OnboardingApplication.restore(id,userId,folio,parsedRole,legalName,new Rfc(rfc),new Curp(curp),
        clabe==null?null:new Clabe(clabe),parsedStatus,version,depositReference,
        depositAmount,depositProofKey,trackingKey,active,regimenFiscal);
  }
}
