package com.aarogyam.repo;

import com.aarogyam.model.AdvantageItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdvantageItemRepository extends JpaRepository<AdvantageItem, Long> {
    List<AdvantageItem> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
