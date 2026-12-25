package com.aarogyam.repo;

import com.aarogyam.model.MessageTemplate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageTemplateRepository extends JpaRepository<MessageTemplate, Long> {
    Optional<MessageTemplate> findByTemplateCodeIgnoreCaseAndActiveTrue(String templateCode);
    List<MessageTemplate> findAllByOrderByChannelAscNameAsc();
}
