package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.enums.AuctionLotStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name="auction_lot")
public class AuctionLotEntity {
  @Id private UUID id;
  @Column(name="auction_id",nullable=false) private UUID auctionId;
  @Column(name="unit_id",nullable=false,unique=true) private UUID unitId;
  @Column(nullable=false) private String status;
  @Column(name="starting_price",nullable=false,precision=14,scale=2) private BigDecimal startingPrice;
  @Column(name="minimum_increment",nullable=false,precision=14,scale=2) private BigDecimal increment;
  @Column(name="closes_at",nullable=false) private Instant closesAt;
  @Column(name="extension_window",nullable=false) private int extensionWindow;
  @Column(name="extension_duration",nullable=false) private int extensionDuration;
  @Column(name="current_bid",precision=14,scale=2) private BigDecimal currentBid;
  @Column(name="current_bidder") private UUID currentBidder;
  @Version private long version;

  protected AuctionLotEntity() {}
  public static AuctionLotEntity create(UUID auction,UUID unit,BigDecimal start,BigDecimal inc,Instant close,int window,int duration){
    var l=new AuctionLotEntity(); l.id=UUID.randomUUID(); l.auctionId=auction; l.unitId=unit;
    l.status=AuctionLotStatus.ACTIVO.name(); l.startingPrice=start; l.increment=inc; l.closesAt=close;
    l.extensionWindow=window; l.extensionDuration=duration; return l;
  }
  public UUID getId(){return id;} public UUID getAuctionId(){return auctionId;} public UUID getUnitId(){return unitId;}
  public String getStatus(){return status;} public BigDecimal getStartingPrice(){return startingPrice;} public BigDecimal getIncrement(){return increment;}
  public Instant getClosesAt(){return closesAt;} public BigDecimal getCurrentBid(){return currentBid;} public UUID getCurrentBidder(){return currentBidder;}
  private AuctionLotStatus currentStatus(){
    try{return AuctionLotStatus.valueOf(status);}catch(IllegalArgumentException e){throw new IllegalStateException("El estado del lote almacenado no es válido");}
  }
  public void placeBid(UUID bidder,BigDecimal amount,Instant now){
    if(currentStatus()!=AuctionLotStatus.ACTIVO) throw new IllegalStateException("El lote no está activo");
    if(amount==null) throw new IllegalArgumentException("El monto de la puja es obligatorio");
    if(!now.isBefore(closesAt)) throw new IllegalStateException("El lote ya cerró");
    var minimum=currentBid==null?startingPrice:currentBid.add(increment);
    if(amount.compareTo(minimum)<0) throw new IllegalArgumentException("La puja debe ser al menos "+minimum);
    currentBid=amount; currentBidder=bidder;
    if(java.time.Duration.between(now,closesAt).getSeconds()<=extensionWindow) closesAt=closesAt.plusSeconds(extensionDuration);
  }
  public void voidBid(UUID bidder,BigDecimal priorBid,UUID priorBidder){
    if(currentStatus()!=AuctionLotStatus.ACTIVO) throw new IllegalStateException("El lote no está activo");
    if(bidder==null||!bidder.equals(currentBidder)) throw new IllegalStateException("Solo se puede anular la puja vigente");
    currentBid=priorBid; currentBidder=priorBidder;
  }
  public void close(){
    if(currentStatus()!=AuctionLotStatus.ACTIVO) throw new IllegalStateException("El lote no está activo");
    status=AuctionLotStatus.CERRADO.name();
  }
  public void cancel(){
    if(currentStatus()!=AuctionLotStatus.ACTIVO) throw new IllegalStateException("Solo se cancela un lote activo");
    status=AuctionLotStatus.CANCELADO.name();
  }
}
