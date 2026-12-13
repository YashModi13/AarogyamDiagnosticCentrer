package com.aarogyam.repo;

import com.aarogyam.model.NavLink;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NavLinkRepository extends JpaRepository<NavLink, Long> {
    List<NavLink> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
