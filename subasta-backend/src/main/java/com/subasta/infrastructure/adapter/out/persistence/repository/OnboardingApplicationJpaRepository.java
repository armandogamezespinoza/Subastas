package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.OnboardingApplicationEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnboardingApplicationJpaRepository extends JpaRepository<OnboardingApplicationEntity, UUID> {
  Optional<OnboardingApplicationEntity> findByUserId(UUID userId);
  boolean existsByRfc(String rfc);
  boolean existsByCurp(String curp);
  boolean existsByClabe(String clabe);
}
