package com.aarogyam.repo;

import com.aarogyam.model.WorkflowStep;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkflowStepRepository extends JpaRepository<WorkflowStep, Long> {
    List<WorkflowStep> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
