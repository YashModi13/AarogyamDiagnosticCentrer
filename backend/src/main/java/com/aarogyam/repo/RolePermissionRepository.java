package com.aarogyam.repo;

import com.aarogyam.model.RolePermission;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePermissionRepository extends JpaRepository<RolePermission, String> {
    List<RolePermission> findByActiveTrueOrderByRoleCodeAsc();
}
