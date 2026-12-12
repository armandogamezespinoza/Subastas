package com.subasta.infrastructure.adapter.out.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "outbox_event")
public class OutboxEventEntity {
  @Id private UUID id;
  @Column(name = "event_type", nullable = false, length = 100) private String eventType;
  @Column(name = "aggregate_id") private UUID aggregateId;
  @Column(nullable = false, columnDefinition = "text") private String payload;
  @Column(nullable = false) private int attempts;
  @Column(name = "available_at", nullable = false) private Instant availableAt;
  @Column(name = "processed_at") private Instant processedAt;
  @Column(name = "created_at", nullable = false) private Instant createdAt;
  protected OutboxEventEntity() {}
  public OutboxEventEntity(String eventType, String payload, Instant now) {
    this.id = UUID.randomUUID(); this.eventType = eventType; this.payload = payload;
    this.createdAt = now; this.availableAt = now; this.attempts = 0;
  }
  public UUID getId() { return id; }
  public Instant getAvailableAt() { return availableAt; }
  public Instant getProcessedAt() { return processedAt; }
  public String getPayload() { return payload; }
  public String getEventType() { return eventType; }
  public int getAttempts() { return attempts; }
  public void markProcessed(Instant now) { processedAt = now; }
  public void retryAt(Instant now) { attempts++; availableAt = now; }
}
