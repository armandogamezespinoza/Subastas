package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.OnboardingApplicationEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnboardingApplicationJpaRepository extends JpaRepository<OnboardingApplicationEntity, UUID> {
  Optional<OnboardingApplicationEntity> findByUserIdAndRole(UUID userId, String role);
  boolean existsByRfc(String rfc);
  boolean existsByRfcAndUserIdNot(String rfc, UUID userId);
  boolean existsByCurp(String curp);
  boolean existsByCurpAndUserIdNot(String curp, UUID userId);
  boolean existsByClabe(String clabe);
}
