package com.aarogyam.repo;

import com.aarogyam.model.HeroOfferSlide;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HeroOfferSlideRepository extends JpaRepository<HeroOfferSlide, Long> {
    List<HeroOfferSlide> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
