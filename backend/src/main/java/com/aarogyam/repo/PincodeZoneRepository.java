package com.aarogyam.repo;

import com.aarogyam.model.PincodeZone;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PincodeZoneRepository extends JpaRepository<PincodeZone, String> {
    Optional<PincodeZone> findByPrefixDigitAndActiveTrue(String prefixDigit);
}
