package com.subasta.infrastructure.adapter.out.persistence.repository;
import com.subasta.infrastructure.adapter.out.persistence.entity.VehicleUnitEntity;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface VehicleUnitJpaRepository extends JpaRepository<VehicleUnitEntity,UUID>{boolean existsByVin(String vin);List<VehicleUnitEntity> findBySellerId(UUID sellerId);}
