package com.aarogyam.repo;

import com.aarogyam.model.FaqItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FaqItemRepository extends JpaRepository<FaqItem, Long> {
    List<FaqItem> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
