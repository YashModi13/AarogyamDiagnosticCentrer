package com.aarogyam.repo;

import com.aarogyam.model.LoginOtpChallenge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface LoginOtpChallengeRepository extends JpaRepository<LoginOtpChallenge, String> {
    @Modifying
    @Transactional
    @Query("update LoginOtpChallenge c set c.consumed = true where c.userId = :uid and c.consumed = false")
    int consumeAllForUser(@Param("uid") Long userId);
}
