package com.subasta.infrastructure.adapter.out.persistence.repository;

import com.subasta.infrastructure.adapter.out.persistence.entity.OutboxEventEntity;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface OutboxEventJpaRepository extends JpaRepository<OutboxEventEntity, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select e from OutboxEventEntity e where e.processedAt is null and e.availableAt <= :now order by e.createdAt asc")
  List<OutboxEventEntity> findPendingForUpdate(@Param("now") Instant now, org.springframework.data.domain.Pageable pageable);
}
