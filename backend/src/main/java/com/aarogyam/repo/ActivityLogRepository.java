package com.aarogyam.repo;

import com.aarogyam.model.ActivityLog;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long>, JpaSpecificationExecutor<ActivityLog> {
    List<ActivityLog> findTop200ByOrderByCreatedAtDescIdDesc();
    Page<ActivityLog> findByActorUserId(Long actorUserId, Pageable pageable);
}
