package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.enums.PhotoSlot;
import com.subasta.domain.port.out.StoragePort;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name="vehicle_document")
public class VehicleDocumentEntity {
  @Id private UUID id;
  @Column(name="unit_id", nullable=false) private UUID unitId;
  @Column(name="document_type", nullable=false, length=40) private String documentType;
  @Enumerated(EnumType.STRING) @Column(name="photo_slot", length=40) private PhotoSlot photoSlot;
  @Column(name="original_filename", nullable=false, length=255) private String originalFilename;
  @Column(name="media_type", nullable=false, length=128) private String mediaType;
  @Column(name="storage_key", nullable=false, unique=true, length=512) private String storageKey;
  @Column(nullable=false, length=64) private String sha256;
  @Column(name="created_at", nullable=false) private Instant createdAt;
  @Column(name="expires_at") private LocalDate expiresAt;
  protected VehicleDocumentEntity() {}
  public VehicleDocumentEntity(UUID unitId, String documentType, PhotoSlot slot, String filename, StoragePort.StoredDocument stored) {
    this.id=UUID.randomUUID(); this.unitId=unitId; this.documentType=documentType; this.photoSlot=slot;
    this.originalFilename=filename; this.mediaType=stored.detectedMediaType(); this.storageKey=stored.key();
    this.sha256=stored.sha256().value(); this.createdAt=Instant.now();
  }
  public UUID getId(){return id;} public UUID getUnitId(){return unitId;} public String getDocumentType(){return documentType;}
  public PhotoSlot getPhotoSlot(){return photoSlot;} public String getOriginalFilename(){return originalFilename;}
  public String getMediaType(){return mediaType;} public String getStorageKey(){return storageKey;} public String getSha256(){return sha256;}
  public Instant getCreatedAt(){return createdAt;} public LocalDate getExpiresAt(){return expiresAt;}
}
