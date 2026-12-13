package com.aarogyam.repo;

import com.aarogyam.model.HomeSection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HomeSectionRepository extends JpaRepository<HomeSection, Long> {
    List<HomeSection> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
