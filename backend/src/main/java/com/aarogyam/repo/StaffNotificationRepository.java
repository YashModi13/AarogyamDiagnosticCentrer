package com.aarogyam.repo;

import com.aarogyam.model.StaffNotification;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface StaffNotificationRepository extends JpaRepository<StaffNotification, Long> {
    List<StaffNotification> findTop30ByRecipientUserIdOrderByCreatedAtDescIdDesc(Long recipientUserId);
    Page<StaffNotification> findByRecipientUserId(Long recipientUserId, Pageable pageable);
    Page<StaffNotification> findByRecipientUserIdAndReadFalse(Long recipientUserId, Pageable pageable);
    long countByRecipientUserIdAndReadFalse(Long recipientUserId);
    Optional<StaffNotification> findByIdAndRecipientUserId(Long id, Long recipientUserId);

    @Modifying
    @Transactional
    @Query("update StaffNotification n set n.read = true where n.recipientUserId = :uid and n.read = false")
    int markAllReadForUser(@Param("uid") Long recipientUserId);

    @Modifying
    @Transactional
    @Query("delete from StaffNotification n where n.id = :id and n.recipientUserId = :uid")
    int deleteByIdAndRecipientUserId(@Param("id") Long id, @Param("uid") Long recipientUserId);
}
