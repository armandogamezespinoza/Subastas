package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.OnboardingDocumentEntity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OnboardingDocumentJpaRepository extends JpaRepository<OnboardingDocumentEntity, UUID> {
  boolean existsBySha256(String sha256);
  java.util.List<OnboardingDocumentEntity> findByApplicationIdOrderByCreatedAtAsc(UUID applicationId);
}
