package com.subasta.application.service;

import com.subasta.domain.enums.PhotoSlot;
import com.subasta.domain.port.out.PdfWatermarkPort;
import com.subasta.domain.port.out.StoragePort;
import com.subasta.domain.valueobject.Vin;
import com.subasta.infrastructure.adapter.in.rest.ApiException;
import com.subasta.infrastructure.adapter.out.persistence.entity.VehicleUnitEntity;
import com.subasta.infrastructure.adapter.out.persistence.repository.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service public class VehicleInventoryService {
  private final UserJpaRepository users; private final OnboardingApplicationJpaRepository applications;
  private final VehicleUnitJpaRepository units; private final StoragePort storage; private final PdfWatermarkPort watermark;
  public VehicleInventoryService(UserJpaRepository users,OnboardingApplicationJpaRepository applications,VehicleUnitJpaRepository units,StoragePort storage,PdfWatermarkPort watermark){this.users=users;this.applications=applications;this.units=units;this.storage=storage;this.watermark=watermark;}
  @Transactional public VehicleUnitEntity create(String email,String rawVin,String description){var user=users.findByEmailIgnoreCase(email).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"USUARIO_NO_ENCONTRADO","No se encontró el usuario"));var profile=applications.findByUserId(user.getId()).orElseThrow(()->new ApiException(HttpStatus.FORBIDDEN,"PERFIL_INACTIVO","El vendedor debe tener un perfil activo"));if(!user.isActive()||!profile.getStatus().equals("ACTIVO"))throw new ApiException(HttpStatus.FORBIDDEN,"PERFIL_INACTIVO","El vendedor debe tener un perfil ACTIVO");Vin vin;try{vin=new Vin(rawVin);}catch(IllegalArgumentException e){throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"VIN_INVALIDO",e.getMessage());}if(units.existsByVin(vin.value()))throw new ApiException(HttpStatus.CONFLICT,"VIN_DUPLICADO","El VIN ya está registrado");return units.save(VehicleUnitEntity.create(user.getId(),vin.value(),description));}
  @Transactional(readOnly=true) public List<VehicleUnitEntity> list(String email,boolean staff){if(staff)return units.findAll();var user=users.findByEmailIgnoreCase(email).orElseThrow();return units.findBySellerId(user.getId());}
  @Transactional(readOnly=true) public VehicleUnitEntity get(UUID id,String email,boolean staff){var unit=units.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"UNIDAD_NO_ENCONTRADA","No se encontró la unidad"));var user=users.findByEmailIgnoreCase(email).orElseThrow();if(!staff&&!unit.getSellerId().equals(user.getId()))throw new ApiException(HttpStatus.FORBIDDEN,"ACCESO_DENEGADO","La unidad pertenece a otro vendedor");return unit;}
  @Transactional public VehicleUnitEntity invoice(UUID id,String email,String filename,byte[] pdf){var unit=owned(id,email);var stamped=watermark.stampCopy(pdf);var stored=storage.store(unit.getSellerId(),filename,stamped,"application/pdf");unit.invoice(stored.key());return unit;}
  @Transactional public VehicleUnitEntity photo(UUID id,String email,PhotoSlot slot,String filename,byte[] bytes){var unit=owned(id,email);var stored=storage.store(unit.getSellerId(),filename,bytes,"image/*");unit.photo(slot,stored.key());return unit;}
  @Transactional public VehicleUnitEntity submit(UUID id,String email){var unit=owned(id,email);try{unit.submit();}catch(IllegalStateException e){throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,"REQUISITOS_UNIDAD_INCOMPLETOS",e.getMessage());}return unit;}
  @Transactional public VehicleUnitEntity update(UUID id,String email,String description){var unit=owned(id,email);unit.updateDescription(description);return unit;}
  @Transactional public VehicleUnitEntity decide(UUID id,boolean approved){var unit=units.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"UNIDAD_NO_ENCONTRADA","No se encontró la unidad"));unit.decide(approved);return unit;}
  private VehicleUnitEntity owned(UUID id,String email){var unit=units.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"UNIDAD_NO_ENCONTRADA","No se encontró la unidad"));var user=users.findByEmailIgnoreCase(email).orElseThrow();if(!unit.getSellerId().equals(user.getId()))throw new ApiException(HttpStatus.FORBIDDEN,"ACCESO_DENEGADO","La unidad pertenece a otro vendedor");return unit;}
  public record View(UUID id,UUID sellerId,String vin,String status,String invoiceKey,Map<PhotoSlot,String> photos,String description){public static View from(VehicleUnitEntity e){return new View(e.getId(),e.getSellerId(),e.getVin(),e.getStatus(),e.getInvoiceKey(),e.getPhotos(),e.getDescription());}}
}
