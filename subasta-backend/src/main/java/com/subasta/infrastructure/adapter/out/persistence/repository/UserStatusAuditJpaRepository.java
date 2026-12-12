package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.UserStatusAuditEntity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserStatusAuditJpaRepository extends JpaRepository<UserStatusAuditEntity, UUID> {}
