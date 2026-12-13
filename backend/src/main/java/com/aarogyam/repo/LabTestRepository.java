package com.aarogyam.repo;

import com.aarogyam.model.LabTest;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface LabTestRepository extends JpaRepository<LabTest, Long>, JpaSpecificationExecutor<LabTest> {
    List<LabTest> findByActiveTrueOrderByDisplayOrderAscIdAsc();
    List<LabTest> findByActiveTrueAndCategoryIgnoreCaseOrderByDisplayOrderAscIdAsc(String category);
    List<LabTest> findByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndCategoryContainingIgnoreCaseOrderByDisplayOrderAsc(String name, String category);

    @Query("select distinct t.category from LabTest t where t.active = true order by t.category asc")
    List<String> findDistinctActiveCategories();
}
