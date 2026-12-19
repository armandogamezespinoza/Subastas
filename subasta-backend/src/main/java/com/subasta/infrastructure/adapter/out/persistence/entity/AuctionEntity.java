package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.enums.AuctionStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name="auction")
public class AuctionEntity {
  @Id private UUID id;
  @Column(nullable=false) private String name;
  @Column(nullable=false) private String status;
  @Column(name="starts_at",nullable=false) private Instant startsAt;
  @Column(name="closes_at",nullable=false) private Instant closesAt;
  @Column(name="created_at",nullable=false) private Instant createdAt;

  protected AuctionEntity() {}

  public static AuctionEntity create(String name,Instant starts,Instant closes) {
    var a=new AuctionEntity(); a.id=UUID.randomUUID(); a.name=name;
    a.status=AuctionStatus.PROGRAMADA.name(); a.startsAt=starts; a.closesAt=closes; a.createdAt=Instant.now();
    return a;
  }

  public UUID getId(){return id;} public String getName(){return name;} public String getStatus(){return status;}
  public Instant getStartsAt(){return startsAt;} public Instant getClosesAt(){return closesAt;}

  private AuctionStatus currentStatus(){
    try { return AuctionStatus.valueOf(status); }
    catch(IllegalArgumentException e){ throw new IllegalStateException("El estado de subasta almacenado no es válido"); }
  }

  public void update(String name,Instant starts,Instant closes){
    if(currentStatus()!=AuctionStatus.PROGRAMADA) throw new IllegalStateException("Solo se modifica una subasta programada");
    if(name!=null&&!name.isBlank()) this.name=name;
    if(starts!=null) this.startsAt=starts;
    if(closes!=null) this.closesAt=closes;
    if(!closesAt.isAfter(startsAt)) throw new IllegalArgumentException("El cierre debe ser posterior al inicio");
  }
  public void start(){
    if(currentStatus()!=AuctionStatus.PROGRAMADA) throw new IllegalStateException("La subasta no está programada");
    status=AuctionStatus.EN_CURSO.name();
  }
  public void close(){
    if(currentStatus()!=AuctionStatus.EN_CURSO) throw new IllegalStateException("La subasta no está en curso");
    status=AuctionStatus.FINALIZADA.name();
  }
  public void cancel(){
    AuctionStatus current=currentStatus();
    if(current==AuctionStatus.FINALIZADA||current==AuctionStatus.CANCELADA) throw new IllegalStateException("La subasta ya no admite cancelación");
    status=AuctionStatus.CANCELADA.name();
  }
}
