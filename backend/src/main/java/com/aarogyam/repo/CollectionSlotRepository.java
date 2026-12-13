package com.aarogyam.repo;

import com.aarogyam.model.CollectionSlot;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CollectionSlotRepository extends JpaRepository<CollectionSlot, Long> {
    List<CollectionSlot> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
