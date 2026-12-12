package com.subasta.infrastructure.adapter.out.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_status_audit")
public class UserStatusAuditEntity {
  @Id private UUID id;
  @Column(name = "target_user_id", nullable = false) private UUID targetUserId;
  @Column(name = "actor_email", nullable = false, length = 320) private String actorEmail;
  @Column(nullable = false, length = 24) private String action;
  @Column(nullable = false, columnDefinition = "text") private String reason;
  @Column(name = "created_at", nullable = false) private Instant createdAt;
  protected UserStatusAuditEntity() {}
  public UserStatusAuditEntity(UUID target, String actor, String action, String reason) {
    this.id=UUID.randomUUID(); this.targetUserId=target; this.actorEmail=actor; this.action=action; this.reason=reason; this.createdAt=Instant.now();
  }
}
