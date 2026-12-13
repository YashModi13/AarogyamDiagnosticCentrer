package com.aarogyam.repo;

import com.aarogyam.model.PrescriptionRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface PrescriptionRequestRepository extends JpaRepository<PrescriptionRequest, Long>, JpaSpecificationExecutor<PrescriptionRequest> {}
