package com.subasta.domain.model;

import com.subasta.domain.enums.Role;
import com.subasta.domain.valueobject.Clabe;
import com.subasta.domain.valueobject.Curp;
import com.subasta.domain.valueobject.Rfc;
import java.math.BigDecimal;
import java.util.Objects;
import java.util.UUID;

public final class OnboardingApplication {
  public enum Status { ENVIADO, EN_REVISION, DEVUELTO_DATOS_FALTANTES, APROBADO, VERIFICADO, RECHAZADO, ACTIVO }
  public enum Decision { APROBAR, VERIFICAR, DEVOLVER, RECHAZAR }
  private final UUID id;
  private final UUID userId;
  private final String folio;
  private final Role role;
  private String legalName;
  private Rfc rfc;
  private Curp curp;
  private Clabe clabe;
  private String regimenFiscal;
  private Status status = Status.ENVIADO;
  private long version;
  private String depositReference;
  private BigDecimal depositAmount;
  private String depositProofKey;
  private String trackingKey;
  private boolean active;

  private OnboardingApplication(UUID id, UUID userId, String folio, Role role, String legalName,
      Rfc rfc, Curp curp, Clabe clabe, String regimenFiscal) {
    this.id=Objects.requireNonNull(id); this.userId=Objects.requireNonNull(userId);
    if (folio == null || !folio.matches("(?:CMP|VND)-[0-9]{4,}")) throw new IllegalArgumentException("El folio KYC no es válido");
    if (legalName == null || legalName.isBlank()) throw new IllegalArgumentException("El nombre legal es obligatorio");
    this.folio=folio; this.role=role; this.legalName=legalName.trim(); this.rfc=Objects.requireNonNull(rfc); this.curp=Objects.requireNonNull(curp); this.clabe=clabe;
    this.regimenFiscal=regimenFiscal;
    if (role == Role.VENDEDOR && clabe == null) throw new IllegalArgumentException("El vendedor debe registrar una CLABE válida");
    if (role != Role.VENDEDOR && role != Role.COMPRADOR) throw new IllegalArgumentException("Solo comprador o vendedor puede iniciar onboarding");
  }
  public static OnboardingApplication buyer(UUID userId, String folio, String name, Rfc rfc, Curp curp) {
    return new OnboardingApplication(UUID.randomUUID(), userId, folio, Role.COMPRADOR, name, rfc, curp, null, null);
  }
  public static OnboardingApplication seller(UUID userId, String folio, String name, Rfc rfc, Curp curp, Clabe clabe) {
    return seller(userId,folio,name,rfc,curp,clabe,null);
  }
  public static OnboardingApplication seller(UUID userId, String folio, String name, Rfc rfc, Curp curp, Clabe clabe, String regimenFiscal) {
    return new OnboardingApplication(UUID.randomUUID(), userId, folio, Role.VENDEDOR, name, rfc, curp, clabe, regimenFiscal);
  }
  public static OnboardingApplication restore(UUID id, UUID userId, String folio, Role role, String name,
      Rfc rfc, Curp curp, Clabe clabe, Status status, long version, String depositReference,
      BigDecimal depositAmount, String depositProofKey, String trackingKey, boolean active, String regimenFiscal) {
    OnboardingApplication application = new OnboardingApplication(id, userId, folio, role, name, rfc, curp, clabe, regimenFiscal);
    application.status = status; application.version = version; application.depositReference = depositReference;
    application.depositAmount = depositAmount; application.depositProofKey = depositProofKey;
    application.trackingKey = trackingKey; application.active = active; return application;
  }
  public void markUnderReview() { if (role != Role.VENDEDOR) throw new IllegalStateException("Solo un perfil vendedor puede iniciar esta revisión"); status=Status.EN_REVISION; }
  public void decide(long expectedVersion, Decision decision, String referenceSuffix) {
    if (version != expectedVersion) throw new IllegalStateException("La solicitud cambió; vuelve a cargarla y utiliza su ETag actual");
    if (status != Status.ENVIADO && status != Status.EN_REVISION)
      throw new IllegalStateException("La solicitud no admite dictamen en su estado actual");
    switch (decision) {
      case APROBAR -> {
        if (role != Role.VENDEDOR) throw new IllegalArgumentException("El comprador se dictamina como VERIFICADO");
        approveDeposit(referenceSuffix, "VND", "3000.00"); status = Status.APROBADO;
      }
      case VERIFICAR -> {
        if (role != Role.COMPRADOR) throw new IllegalArgumentException("El vendedor se dictamina como APROBADO");
        approveDeposit(referenceSuffix, "CMP", "5000.00"); status = Status.VERIFICADO;
      }
      case DEVOLVER -> status = Status.DEVUELTO_DATOS_FALTANTES;
      case RECHAZAR -> status = Status.RECHAZADO;
    }
    version++;
  }
  private void approveDeposit(String suffix, String prefix, String amount) {
    if (suffix == null || !suffix.matches("[0-9]{6}")) throw new IllegalArgumentException("El sufijo de referencia debe tener seis dígitos");
    depositReference = prefix + folio.substring(3) + "-" + suffix;
    depositAmount = new BigDecimal(amount);
  }
  public void submitDepositProof(String proofKey, String tracking) {
    if (depositReference == null || status == Status.RECHAZADO || active) throw new IllegalStateException("No se puede enviar un depósito en el estado actual");
    if (proofKey == null || proofKey.isBlank() || tracking == null || tracking.isBlank()) throw new IllegalArgumentException("El comprobante y la clave de rastreo son obligatorios");
    depositProofKey=proofKey; trackingKey=tracking;
  }
  public void reconcileDeposit() {
    reconcileDeposit(this.version);
  }
  public void reconcileDeposit(long expectedVersion) {
    if (version != expectedVersion) throw new IllegalStateException("La solicitud cambió; vuelve a cargarla y utiliza su ETag actual");
    if (depositProofKey == null || trackingKey == null) throw new IllegalStateException("El depósito no tiene comprobante pendiente de conciliación");
    if (status != Status.APROBADO && status != Status.VERIFICADO) throw new IllegalStateException("El expediente no está aprobado para conciliación");
    active=true; status=Status.ACTIVO; version++;
  }
  public void updateReturnedData(String legalName, Rfc rfc, Curp curp, Clabe clabe) {
    if (status != Status.DEVUELTO_DATOS_FALTANTES) throw new IllegalStateException("El expediente no está devuelto para corrección");
    if (legalName == null || legalName.isBlank()) throw new IllegalArgumentException("El nombre legal es obligatorio");
    if (role == Role.VENDEDOR && clabe == null) throw new IllegalArgumentException("El vendedor debe registrar una CLABE válida");
    this.legalName=legalName.trim(); this.rfc=Objects.requireNonNull(rfc); this.curp=Objects.requireNonNull(curp); this.clabe=clabe;
    status=Status.ENVIADO; version++;
  }
  public UUID id() { return id; }
  public UUID userId() { return userId; }
  public String folio() { return folio; }
  public Role role() { return role; }
  public String legalName() { return legalName; }
  public Rfc rfc() { return rfc; }
  public Curp curp() { return curp; }
  public Clabe clabe() { return clabe; }
  public String regimenFiscal() { return regimenFiscal; }
  public Status status() { return status; }
  public long version() { return version; }
  public String depositReference() { return depositReference; }
  public BigDecimal depositAmount() { return depositAmount; }
  public String depositProofKey() { return depositProofKey; }
  public String trackingKey() { return trackingKey; }
  public boolean active() { return active; }
}
