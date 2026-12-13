package com.aarogyam.repo;

import com.aarogyam.model.HealthPackage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface HealthPackageRepository extends JpaRepository<HealthPackage, Long>, JpaSpecificationExecutor<HealthPackage> {
    List<HealthPackage> findByActiveTrueOrderByDisplayOrderAscIdAsc();
    List<HealthPackage> findByActiveTrueAndCategoryIgnoreCaseOrderByDisplayOrderAscIdAsc(String category);
    List<HealthPackage> findByActiveTrueAndNameContainingIgnoreCaseOrActiveTrueAndIncludesContainingIgnoreCaseOrderByDisplayOrderAsc(String name, String includes);

    @Query("select distinct p.category from HealthPackage p where p.active = true order by p.category asc")
    List<String> findDistinctActiveCategories();
}
