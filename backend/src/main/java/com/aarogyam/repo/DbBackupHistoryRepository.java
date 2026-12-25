package com.aarogyam.repo;

import com.aarogyam.model.DbBackupHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DbBackupHistoryRepository extends JpaRepository<DbBackupHistory, Long> {
    Page<DbBackupHistory> findByOperationTypeIgnoreCase(String operationType, Pageable pageable);
}
