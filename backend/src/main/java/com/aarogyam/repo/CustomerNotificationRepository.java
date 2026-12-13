package com.aarogyam.repo;

import com.aarogyam.model.CustomerNotification;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CustomerNotificationRepository extends JpaRepository<CustomerNotification, Long>, JpaSpecificationExecutor<CustomerNotification> {
    List<CustomerNotification> findTop30ByPhoneOrderByCreatedAtDescIdDesc(String phone);
    long countByPhoneAndReadFalse(String phone);
    List<CustomerNotification> findTop100ByOrderByCreatedAtDescIdDesc();
    List<CustomerNotification> findByBookingIdOrderByCreatedAtDescIdDesc(Long bookingId);
    List<CustomerNotification> findByBookingIdInOrderByCreatedAtDescIdDesc(Collection<Long> bookingIds);
    long countByWhatsappSentTrue();
    long countBySmsSentTrue();
    long countByReadTrue();
}
