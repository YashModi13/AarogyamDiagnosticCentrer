package com.aarogyam.repo;

import com.aarogyam.model.MessageDispatchLog;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface MessageDispatchLogRepository
        extends JpaRepository<MessageDispatchLog, Long>, JpaSpecificationExecutor<MessageDispatchLog> {
    long countByChannelIgnoreCaseAndStatusIgnoreCase(String channel, String status);
    long countByStatusIgnoreCase(String status);
    long countByCategoryNotIgnoreCase(String category);
    long countByChannelIgnoreCaseAndStatusIgnoreCaseAndCreatedAtGreaterThanEqual(
            String channel, String status, LocalDateTime since);
}
