package com.subasta.infrastructure.adapter.in.rest;

import com.subasta.application.service.VehicleInventoryService;
import com.subasta.domain.enums.PhotoSlot;
import jakarta.validation.constraints.NotBlank;
import java.io.IOException;
import java.util.List;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController public class VehicleController {
  private final VehicleInventoryService inventory;
  public VehicleController(VehicleInventoryService inventory){this.inventory=inventory;}
  @PostMapping("/api/v1/vehicles") public ResponseEntity<VehicleInventoryService.View> create(Authentication auth,@RequestBody CreateRequest request){return ResponseEntity.status(201).body(VehicleInventoryService.View.from(inventory.create(auth.getName(),request.vin(),request.description())));}
  @GetMapping("/api/v1/vehicles") public CollectionPage<VehicleInventoryService.View> list(Authentication auth,@RequestParam(defaultValue="1")int pageNumber,@RequestParam(defaultValue="25")int pageSize){boolean staff=auth.getAuthorities().stream().anyMatch(a->a.getAuthority().matches("ROLE_(CONTROLER|MODERADOR|ADMINISTRADOR)"));return CollectionPage.of(inventory.list(auth.getName(),staff).stream().map(VehicleInventoryService.View::from).toList(),pageNumber,pageSize,"/api/v1/vehicles");}
  @GetMapping("/api/v1/vehicles/{id}") public VehicleInventoryService.View get(@PathVariable UUID id,Authentication auth){boolean staff=auth.getAuthorities().stream().anyMatch(a->a.getAuthority().matches("ROLE_(CONTROLER|MODERADOR|ADMINISTRADOR)"));return VehicleInventoryService.View.from(inventory.get(id,auth.getName(),staff));}
  @PutMapping("/api/v1/vehicles/{id}") public VehicleInventoryService.View update(@PathVariable UUID id,Authentication auth,@RequestBody UpdateRequest request){return VehicleInventoryService.View.from(inventory.update(id,auth.getName(),request.description()));}
  @PostMapping(value="/api/v1/vehicles/{id}/invoice",consumes=MediaType.MULTIPART_FORM_DATA_VALUE) public VehicleInventoryService.View invoice(@PathVariable UUID id,Authentication auth,@RequestPart("file") MultipartFile file)throws IOException{return VehicleInventoryService.View.from(inventory.invoice(id,auth.getName(),file.getOriginalFilename(),file.getBytes()));}
  @PutMapping(value="/api/v1/vehicles/{id}/photos/{slot}",consumes=MediaType.MULTIPART_FORM_DATA_VALUE) public VehicleInventoryService.View photo(@PathVariable UUID id,@PathVariable PhotoSlot slot,Authentication auth,@RequestPart("file") MultipartFile file)throws IOException{return VehicleInventoryService.View.from(inventory.photo(id,auth.getName(),slot,file.getOriginalFilename(),file.getBytes()));}
  @PostMapping("/api/v1/vehicles/{id}/submissions") public ResponseEntity<VehicleInventoryService.View> submit(@PathVariable UUID id,Authentication auth){return ResponseEntity.accepted().body(VehicleInventoryService.View.from(inventory.submit(id,auth.getName())));}
  @org.springframework.cache.annotation.Cacheable("vehicleCatalog") @GetMapping("/api/v1/catalogs/vehicles") public CollectionPage<String> vehicleCatalog(Authentication auth,@RequestParam(defaultValue="1")int pageNumber,@RequestParam(defaultValue="25")int pageSize){return CollectionPage.of(List.of("AUTOMÓVIL","SUV","CAMIONETA","MOTOCICLETA"),pageNumber,pageSize,"/api/v1/catalogs/vehicles");}
  @org.springframework.cache.annotation.Cacheable("taxRegimes") @GetMapping("/api/v1/catalogs/tax-regimes") public CollectionPage<String> taxRegimes(@RequestParam(defaultValue="1")int pageNumber,@RequestParam(defaultValue="25")int pageSize){return CollectionPage.of(List.of("601","603","605","606","612","626"),pageNumber,pageSize,"/api/v1/catalogs/tax-regimes");}
  @GetMapping("/api/v1/reviews/units") public CollectionPage<VehicleInventoryService.View> reviewUnits(@RequestParam(defaultValue="1")int pageNumber,@RequestParam(defaultValue="25")int pageSize){return CollectionPage.of(inventory.list("",true).stream().filter(v->v.getStatus().equals("EN_REVISION")).map(VehicleInventoryService.View::from).toList(),pageNumber,pageSize,"/api/v1/reviews/units");}
  @PatchMapping("/api/v1/reviews/units/{id}/decision") public VehicleInventoryService.View decide(@PathVariable UUID id,@RequestBody Decision request){return VehicleInventoryService.View.from(inventory.decide(id,request.approved()));}
  public record CreateRequest(@NotBlank String vin,String description){}
  public record UpdateRequest(@NotBlank String description){}
  public record Decision(boolean approved){}
}
