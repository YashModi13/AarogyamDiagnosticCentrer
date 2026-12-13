package com.aarogyam.repo;

import com.aarogyam.model.PromoOffer;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface PromoOfferRepository extends JpaRepository<PromoOffer, Long>, JpaSpecificationExecutor<PromoOffer> {
    List<PromoOffer> findByActiveTrueOrderByDisplayOrderAscIdAsc();
    Optional<PromoOffer> findByActiveTrueAndCodeIgnoreCase(String code);
}
