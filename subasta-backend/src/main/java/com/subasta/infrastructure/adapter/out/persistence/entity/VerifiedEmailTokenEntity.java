package com.subasta.infrastructure.adapter.out.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name="verified_email_token")
public class VerifiedEmailTokenEntity {
  @Id @Column(name="token_id",length=64) private String tokenId;
  @Column(nullable=false,length=320) private String email;
  @Column(name="expires_at",nullable=false) private Instant expiresAt;
  @Column(name="consumed_at") private Instant consumedAt;
  @Column(name="created_at",nullable=false) private Instant createdAt;
  protected VerifiedEmailTokenEntity(){}
  public VerifiedEmailTokenEntity(String tokenId,String email,Instant expiresAt){this.tokenId=tokenId;this.email=email;this.expiresAt=expiresAt;this.createdAt=Instant.now();this.consumedAt=Instant.now();}
}
