package com.aarogyam.repo;

import com.aarogyam.model.CatalogCategory;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CatalogCategoryRepository extends JpaRepository<CatalogCategory, Long>, JpaSpecificationExecutor<CatalogCategory> {
    List<CatalogCategory> findByCategoryTypeIgnoreCaseOrderByDisplayOrderAscIdAsc(String categoryType);
    List<CatalogCategory> findByCategoryTypeIgnoreCaseAndActiveTrueOrderByDisplayOrderAscIdAsc(String categoryType);
    List<CatalogCategory> findByActiveTrueOrderByCategoryTypeAscDisplayOrderAscIdAsc();
    Optional<CatalogCategory> findFirstByCategoryTypeIgnoreCaseAndCodeIgnoreCase(String categoryType, String code);
}
