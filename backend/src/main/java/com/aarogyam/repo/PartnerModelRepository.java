package com.aarogyam.repo;

import com.aarogyam.model.PartnerModel;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PartnerModelRepository extends JpaRepository<PartnerModel, Long> {
    List<PartnerModel> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
