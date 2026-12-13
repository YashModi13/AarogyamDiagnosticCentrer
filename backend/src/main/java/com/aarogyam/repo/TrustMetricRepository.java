package com.aarogyam.repo;

import com.aarogyam.model.TrustMetric;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrustMetricRepository extends JpaRepository<TrustMetric, Long> {
    List<TrustMetric> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
