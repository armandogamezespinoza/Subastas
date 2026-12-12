package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.OtpChallengeEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpChallengeJpaRepository extends JpaRepository<OtpChallengeEntity, UUID> {
  Optional<OtpChallengeEntity> findFirstByEmailAndPurposeOrderByCreatedAtDesc(String email, String purpose);
  Optional<OtpChallengeEntity> findFirstByEmailOrderByCreatedAtDesc(String email);
}
