package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.VehicleDocumentEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VehicleDocumentJpaRepository extends JpaRepository<VehicleDocumentEntity, UUID> {
  List<VehicleDocumentEntity> findByUnitIdOrderByCreatedAtAsc(UUID unitId);
}
