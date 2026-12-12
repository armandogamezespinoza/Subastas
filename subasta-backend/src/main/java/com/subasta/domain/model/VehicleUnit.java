package com.subasta.domain.model;

import com.subasta.domain.enums.PhotoSlot;
import com.subasta.domain.valueobject.Vin;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public final class VehicleUnit {
  public enum Status { BORRADOR, EN_REVISION, DEVUELTO_DATOS_FALTANTES, APROBADO, RECHAZADO }
  private final UUID id;
  private final UUID sellerId;
  private final Vin vin;
  private String invoiceStorageKey;
  private final Map<PhotoSlot, String> photos = new EnumMap<>(PhotoSlot.class);
  private Status status = Status.BORRADOR;
  private VehicleUnit(UUID id, UUID sellerId, Vin vin) { this.id=Objects.requireNonNull(id); this.sellerId=Objects.requireNonNull(sellerId); this.vin=Objects.requireNonNull(vin); }
  public static VehicleUnit draft(UUID sellerId, Vin vin) { return new VehicleUnit(UUID.randomUUID(), sellerId, vin); }
  public void attachInvoice(String storageKey) {
    ensureEditable(); if (storageKey == null || storageKey.isBlank()) throw new IllegalArgumentException("La factura debe estar almacenada");
    invoiceStorageKey = storageKey;
  }
  public void attachPhoto(PhotoSlot slot, String storageKey) {
    ensureEditable(); if (storageKey == null || storageKey.isBlank()) throw new IllegalArgumentException("La fotografía debe estar almacenada");
    photos.put(Objects.requireNonNull(slot), storageKey);
  }
  public List<String> missingSubmissionRequirements() {
    List<String> missing = new ArrayList<>();
    if (invoiceStorageKey == null) missing.add("FACTURA");
    for (PhotoSlot slot : PhotoSlot.values()) if (!photos.containsKey(slot)) missing.add(slot.name());
    return List.copyOf(missing);
  }
  public void submit() {
    ensureEditable();
    List<String> missing = missingSubmissionRequirements();
    if (!missing.isEmpty()) throw new IllegalStateException("Faltan requisitos para enviar la unidad: " + String.join(", ", missing));
    status = Status.EN_REVISION;
  }
  public void decide(boolean approved) {
    if (status != Status.EN_REVISION) throw new IllegalStateException("Solo se puede dictaminar una unidad en revisión");
    status = approved ? Status.APROBADO : Status.RECHAZADO;
  }
  private void ensureEditable() {
    if (status != Status.BORRADOR && status != Status.DEVUELTO_DATOS_FALTANTES) throw new IllegalStateException("La unidad no admite cambios en su estado actual");
  }
  public UUID id() { return id; }
  public UUID sellerId() { return sellerId; }
  public Vin vin() { return vin; }
  public String invoiceStorageKey() { return invoiceStorageKey; }
  public Map<PhotoSlot, String> photos() { return Map.copyOf(photos); }
  public Status status() { return status; }
}
