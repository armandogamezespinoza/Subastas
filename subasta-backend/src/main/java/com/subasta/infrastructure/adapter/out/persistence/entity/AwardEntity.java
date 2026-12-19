package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.enums.AwardStatus;
import jakarta.persistence.*;
import java.math.*;
import java.time.*;
import java.util.UUID;

@Entity @Table(name="award")
public class AwardEntity {
  @Id private UUID id;
  @Column(name="lot_id",nullable=false) private UUID lotId;
  @Column(name="bid_id",nullable=false,unique=true) private UUID bidId;
  @Column(name="buyer_id",nullable=false) private UUID buyerId;
  @Column(name="seller_id",nullable=false) private UUID sellerId;
  @Column(name="hammer_price",nullable=false,precision=14,scale=2) private BigDecimal hammerPrice;
  @Column(name="buyer_commission",nullable=false,precision=14,scale=2) private BigDecimal buyerCommission;
  @Column(name="seller_commission",nullable=false,precision=14,scale=2) private BigDecimal sellerCommission;
  @Column(nullable=false,precision=14,scale=2) private BigDecimal iva;
  @Column(name="buyer_total",nullable=false,precision=14,scale=2) private BigDecimal buyerTotal;
  @Column(name="seller_net",nullable=false,precision=14,scale=2) private BigDecimal sellerNet;
  @Column(name="pay_by",nullable=false) private Instant payBy;
  @Column(nullable=false) private String status;
  @Column(name="no_lien_key") private String noLienKey;
  @Column(name="superseded_by") private UUID supersededBy;
  @Column(name="created_at",nullable=false) private Instant createdAt;
  protected AwardEntity() {}

  public static AwardEntity create(AuctionLotEntity lot, BidEntity bid, VehicleUnitEntity unit, Instant now) {
    BigDecimal hammer=bid.getAmount(); BigDecimal buyer=hammer.multiply(new BigDecimal("0.05")).setScale(2,RoundingMode.HALF_UP);
    BigDecimal seller=hammer.multiply(new BigDecimal("0.05")).setScale(2,RoundingMode.HALF_UP); BigDecimal iva=buyer.multiply(new BigDecimal("0.16")).setScale(2,RoundingMode.HALF_UP);
    AwardEntity award=new AwardEntity(); award.id=UUID.randomUUID(); award.lotId=lot.getId(); award.bidId=bid.getId(); award.buyerId=bid.getBidderId(); award.sellerId=unit.getSellerId(); award.hammerPrice=hammer;
    award.buyerCommission=buyer; award.sellerCommission=seller; award.iva=iva; award.buyerTotal=hammer.add(buyer).add(iva); award.sellerNet=hammer.subtract(seller); award.payBy=now.plus(Duration.ofHours(48));
    award.status=AwardStatus.PENDIENTE_PAGO.name(); award.createdAt=now; return award;
  }
  private AwardStatus currentStatus(){try{return AwardStatus.valueOf(status);}catch(IllegalArgumentException e){throw new IllegalStateException("El estado de la adjudicación almacenado no es válido");}}
  public UUID getId(){return id;} public UUID getLotId(){return lotId;} public UUID getBidId(){return bidId;} public UUID getBuyerId(){return buyerId;} public UUID getSellerId(){return sellerId;} public BigDecimal getHammerPrice(){return hammerPrice;} public BigDecimal getBuyerTotal(){return buyerTotal;} public BigDecimal getSellerNet(){return sellerNet;} public String getStatus(){return status;}
  public void noLien(String key){if(currentStatus()!=AwardStatus.PENDIENTE_PAGO)throw new IllegalStateException("La constancia solo se carga antes del pago");if(key==null||key.isBlank())throw new IllegalArgumentException("La constancia debe estar almacenada");noLienKey=key;}
  public void paid(){if(currentStatus()!=AwardStatus.PENDIENTE_PAGO)throw new IllegalStateException("Solo se puede pagar una adjudicación pendiente");status=AwardStatus.PAGADO.name();}
  public void reassigned(UUID newAwardId){if(currentStatus()!=AwardStatus.PENDIENTE_PAGO)throw new IllegalStateException("Solo se puede reasignar una adjudicación pendiente");if(newAwardId==null)throw new IllegalArgumentException("La adjudicación reemplazo es obligatoria");status=AwardStatus.REASIGNADA.name();supersededBy=newAwardId;}
}
