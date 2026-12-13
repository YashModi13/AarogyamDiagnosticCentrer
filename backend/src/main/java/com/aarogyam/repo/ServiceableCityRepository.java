package com.aarogyam.repo;

import com.aarogyam.model.ServiceableCity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceableCityRepository extends JpaRepository<ServiceableCity, Long> {
    List<ServiceableCity> findByActiveTrueOrderByDisplayOrderAscIdAsc();
    Optional<ServiceableCity> findFirstByActiveTrueAndPincode(String pincode);
}
