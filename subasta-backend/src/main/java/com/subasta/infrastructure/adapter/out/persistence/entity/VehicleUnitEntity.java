package com.subasta.infrastructure.adapter.out.persistence.entity;

import com.subasta.domain.enums.PhotoSlot;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.EnumMap;
import java.util.Map;
import java.util.UUID;

@Entity @Table(name="vehicle_unit")
public class VehicleUnitEntity {
  @Id private UUID id;
  @Column(name="seller_id",nullable=false) private UUID sellerId;
  @Column(nullable=false,unique=true,length=17) private String vin;
  @Column(nullable=false,length=40) private String status;
  @Column(name="invoice_key",length=512) private String invoiceKey;
  @Column(length=2000) private String description;
  @Column(name="created_at",nullable=false) private Instant createdAt;
  @ElementCollection(fetch=FetchType.EAGER) @CollectionTable(name="vehicle_photo",joinColumns=@JoinColumn(name="unit_id"))
  @MapKeyColumn(name="slot") @MapKeyEnumerated(EnumType.STRING) @Column(name="storage_key",nullable=false,length=512)
  private Map<PhotoSlot,String> photos=new EnumMap<>(PhotoSlot.class);
  protected VehicleUnitEntity(){}
  public static VehicleUnitEntity create(UUID seller,String vin,String description){var e=new VehicleUnitEntity();e.id=UUID.randomUUID();e.sellerId=seller;e.vin=vin;e.description=description;e.status="BORRADOR";e.createdAt=Instant.now();return e;}
  public UUID getId(){return id;} public UUID getSellerId(){return sellerId;} public String getVin(){return vin;} public String getStatus(){return status;} public String getInvoiceKey(){return invoiceKey;} public Map<PhotoSlot,String> getPhotos(){return Map.copyOf(photos);}
  public String getDescription(){return description;}public void updateDescription(String value){ensureEditable();if(value==null||value.isBlank())throw new IllegalArgumentException("La descripción es obligatoria");description=value.trim();}
  public void invoice(String key){ensureEditable();invoiceKey=key;}
  public void photo(PhotoSlot slot,String key){ensureEditable();photos.put(slot,key);}
  public void submit(){ensureEditable();var missing=new java.util.ArrayList<String>();if(invoiceKey==null)missing.add("FACTURA");for(var slot:PhotoSlot.values())if(!photos.containsKey(slot))missing.add(slot.name());if(!missing.isEmpty())throw new IllegalStateException("Faltan requisitos para enviar la unidad: "+String.join(", ",missing));status="EN_REVISION";}
  public void decide(boolean approved){if(!"EN_REVISION".equals(status))throw new IllegalStateException("Solo se puede dictaminar una unidad en revisión");status=approved?"APROBADO":"DEVUELTO_DATOS_FALTANTES";}
  private void ensureEditable(){if(!"BORRADOR".equals(status)&&!"DEVUELTO_DATOS_FALTANTES".equals(status))throw new IllegalStateException("La unidad no admite cambios en su estado actual");}
}
