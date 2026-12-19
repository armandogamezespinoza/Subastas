package com.subasta.application.service;

import com.subasta.domain.enums.AuctionTransition;
import com.subasta.domain.port.out.AuctionStreamPort;
import com.subasta.infrastructure.adapter.in.rest.ApiException;
import com.subasta.infrastructure.adapter.out.persistence.entity.*;
import com.subasta.infrastructure.adapter.out.persistence.repository.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuctionService {
  private final AuctionJpaRepository auctions; private final AuctionLotJpaRepository lots; private final BidJpaRepository bids;
  private final VehicleUnitJpaRepository units; private final UserJpaRepository users; private final AuctionStreamPort stream; private final SettlementService settlements;
  public AuctionService(AuctionJpaRepository a,AuctionLotJpaRepository l,BidJpaRepository b,VehicleUnitJpaRepository u,UserJpaRepository users,AuctionStreamPort stream,SettlementService settlements){auctions=a;lots=l;bids=b;units=u;this.users=users;this.stream=stream;this.settlements=settlements;}
  @Transactional public AuctionEntity create(String name,Instant start,Instant close){if(name==null||name.isBlank()||close==null||start==null||!close.isAfter(start))throw new IllegalArgumentException("La subasta requiere nombre y un cierre posterior al inicio");return auctions.save(AuctionEntity.create(name,start,close));}
  @Transactional(readOnly=true) public List<AuctionEntity> auctions(){return auctions.findAll();}
  @Transactional(readOnly=true) public AuctionEntity auction(UUID id){return auctions.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"SUBASTA_NO_ENCONTRADA","No se encontró la subasta"));}
  @Transactional public AuctionEntity transition(UUID id,String transition){
    var a=auction(id); AuctionTransition value;
    try{value=AuctionTransition.valueOf(transition);}catch(IllegalArgumentException|NullPointerException e){throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"TRANSICION_INVALIDA","La transición no es válida");}
    switch(value){case START->a.start();case CLOSE->{a.close();lots.findByAuctionId(id).forEach(AuctionLotEntity::close);settlements.generateAwards(id);}case CANCEL->{a.cancel();lots.findByAuctionId(id).forEach(l->{if("ACTIVO".equals(l.getStatus()))l.cancel();});}}
    return a;
  }
  @Transactional public AuctionEntity update(UUID id,String name,Instant starts,Instant closes){var a=auction(id);a.update(name,starts,closes);return a;}
  @Transactional public AuctionLotEntity addLot(UUID auctionId,UUID unitId,BigDecimal start,BigDecimal increment,Instant close,int window,int duration){
    var a=auction(auctionId);if(!"PROGRAMADA".equals(a.getStatus()))throw new ApiException(HttpStatus.CONFLICT,"SUBASTA_NO_PROGRAMADA","Solo se asignan unidades a subastas programadas");
    var unit=units.findById(unitId).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"UNIDAD_NO_ENCONTRADA","No se encontró la unidad"));if(!"APROBADO".equals(unit.getStatus()))throw new ApiException(HttpStatus.CONFLICT,"UNIDAD_NO_APROBADA","Solo unidades aprobadas pueden asignarse a una subasta");
    if(increment==null||increment.signum()<=0||start==null||start.signum()<=0)throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"MONTO_INVALIDO","El precio y el incremento deben ser positivos");
    if(close==null||!close.isAfter(Instant.now()))throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"CIERRE_LOTE_INVALIDO","El cierre del lote debe ser posterior");
    if(window<0||duration<=0)throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"EXTENSION_INVALIDA","Los parámetros de extensión no son válidos");
    return lots.save(AuctionLotEntity.create(auctionId,unitId,start,increment,close,window,duration));
  }
  @Transactional(readOnly=true) public List<AuctionLotEntity> lots(UUID auctionId){return auctionId==null?lots.findAll():lots.findByAuctionId(auctionId);}
  @Transactional public BidEntity bid(UUID lotId,String email,String key,BigDecimal amount){
    if(key==null||!key.matches("(?i)^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"))throw new ApiException(HttpStatus.BAD_REQUEST,"IDEMPOTENCY_KEY_REQUERIDA","Idempotency-Key debe ser un UUID versión 4");
    if(amount==null)throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"MONTO_INVALIDO","El monto de la puja es obligatorio");
    var existing=bids.findByIdempotencyKey(key);if(existing.isPresent()){var prior=existing.get();if(prior.getLotId().equals(lotId)&&prior.getAmount().compareTo(amount)==0)return prior;throw new ApiException(HttpStatus.CONFLICT,"IDEMPOTENCIA_EN_CONFLICTO","La clave de idempotencia ya se utilizó para otra puja");}
    var bidder=users.findByEmailIgnoreCase(email).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USUARIO_NO_ENCONTRADO","No se encontró el comprador"));if(!"COMPRADOR".equals(bidder.getRole())||!bidder.isActive())throw new ApiException(HttpStatus.FORBIDDEN,"COMPRADOR_INACTIVO","Solo compradores activos pueden pujar");
    var lot=lots.lockById(lotId).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"LOTE_NO_ENCONTRADO","No se encontró el lote"));var auction=auction(lot.getAuctionId());if(!"EN_CURSO".equals(auction.getStatus()))throw new ApiException(HttpStatus.CONFLICT,"SUBASTA_NO_EN_CURSO","La subasta no está en curso");
    var now=Instant.now();lot.placeBid(bidder.getId(),amount,now);var bid=bids.save(BidEntity.place(lotId,bidder.getId(),amount,key,now));stream.publish(lot.getAuctionId(),Map.of("type","LOT_BID_PLACED","lotId",lotId.toString(),"bidId",bid.getId().toString(),"amount",amount.toPlainString(),"closesAt",lot.getClosesAt().toString()));return bid;
  }
  @Transactional(readOnly=true) public List<BidEntity> bids(UUID lot){return bids.findByLotIdOrderByPlacedAtAsc(lot);}
  @Transactional public BidEntity voidBid(UUID lot,UUID bid,String reason){
    if(reason==null||reason.isBlank())throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"MOTIVO_REQUERIDO","El motivo de anulación es obligatorio");
    var target=bids.findById(bid).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"PUJA_NO_ENCONTRADA","No se encontró la puja"));if(!target.getLotId().equals(lot))throw new ApiException(HttpStatus.NOT_FOUND,"PUJA_NO_ENCONTRADA","No se encontró la puja");if(target.isVoided())throw new ApiException(HttpStatus.CONFLICT,"PUJA_YA_ANULADA","La puja ya fue anulada");
    var entity=lots.lockById(lot).orElseThrow();var auction=auction(entity.getAuctionId());if(!"EN_CURSO".equals(auction.getStatus()))throw new ApiException(HttpStatus.CONFLICT,"PUJA_NO_ANULABLE","Solo se anulan pujas de subastas en curso");
    var all=bids.findByLotIdOrderByPlacedAtAsc(lot);var prior=all.stream().filter(x->!x.getId().equals(bid)&&!x.isVoided()).max(Comparator.comparing(BidEntity::getPlacedAt));target.voidAs(reason);if(entity.getCurrentBid()!=null&&target.getAmount().compareTo(entity.getCurrentBid())==0&&target.getBidderId().equals(entity.getCurrentBidder())){entity.voidBid(target.getBidderId(),prior.map(BidEntity::getAmount).orElse(null),prior.map(BidEntity::getBidderId).orElse(null));}return target;
  }
  @Transactional public void removeLot(UUID auctionId,UUID lotId){
    var a=auction(auctionId);if(!"PROGRAMADA".equals(a.getStatus()))throw new ApiException(HttpStatus.CONFLICT,"SUBASTA_NO_PROGRAMADA","Solo se eliminan lotes de subastas programadas");
    var lot=lots.findById(lotId).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"LOTE_NO_ENCONTRADO","No se encontró el lote"));if(!lot.getAuctionId().equals(auctionId))throw new ApiException(HttpStatus.NOT_FOUND,"LOTE_NO_ENCONTRADO","No se encontró el lote");if(!bids.findByLotIdOrderByPlacedAtAsc(lotId).isEmpty())throw new ApiException(HttpStatus.CONFLICT,"LOTE_CON_PUJAS","Un lote con pujas debe permanecer en el historial");lots.delete(lot);
  }
}
