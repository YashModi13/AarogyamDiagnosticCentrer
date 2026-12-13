package com.aarogyam.repo;

import com.aarogyam.model.LookupOption;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LookupOptionRepository extends JpaRepository<LookupOption, Long> {
    List<LookupOption> findByActiveTrueOrderByLookupGroupAscDisplayOrderAscIdAsc();
    List<LookupOption> findByLookupGroupIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc(String lookupGroup);
    Optional<LookupOption> findFirstByLookupGroupIgnoreCaseAndOptionCodeIgnoreCaseAndActiveTrue(String lookupGroup, String optionCode);
}
