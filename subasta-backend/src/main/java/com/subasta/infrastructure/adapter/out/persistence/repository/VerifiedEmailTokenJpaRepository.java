package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.VerifiedEmailTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VerifiedEmailTokenJpaRepository extends JpaRepository<VerifiedEmailTokenEntity,String> {}
