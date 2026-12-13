package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.port.out.StoragePort;
import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name="onboarding_document")
public class OnboardingDocumentEntity {
  @Id private UUID id;
  @Column(name="application_id",nullable=false) private UUID applicationId;
  @Column(name="original_filename",nullable=false,length=255) private String originalFilename;
  @Column(name="document_type",nullable=false,length=40) private String documentType;
  @Column(name="media_type",nullable=false,length=128) private String mediaType;
  @Column(name="storage_key",nullable=false,unique=true,length=512) private String storageKey;
  @Column(nullable=false,length=64) private String sha256;
  @Column(name="created_at",nullable=false) private Instant createdAt;
  @Column(name="expires_at") private java.time.LocalDate expiresAt;
  protected OnboardingDocumentEntity() {}
  public OnboardingDocumentEntity(UUID applicationId,String originalFilename,String documentType,StoragePort.StoredDocument stored) {
    this.id=UUID.randomUUID();this.applicationId=applicationId;this.originalFilename=originalFilename;
    this.documentType=documentType;
    this.mediaType=stored.detectedMediaType();this.storageKey=stored.key();this.sha256=stored.sha256().value();this.createdAt=Instant.now();
  }
  public UUID getId(){return id;}
  public String getDocumentType(){return documentType;}
  public UUID getApplicationId(){return applicationId;}
  public String getStorageKey(){return storageKey;}
  public String getOriginalFilename(){return originalFilename;}
  public String getMediaType(){return mediaType;}
  public String getSha256(){return sha256;}
  public java.time.LocalDate getExpiresAt(){return expiresAt;}
  public void setExpiresAt(java.time.LocalDate date){this.expiresAt=date;}
}
