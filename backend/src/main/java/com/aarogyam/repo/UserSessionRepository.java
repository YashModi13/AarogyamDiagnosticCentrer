package com.aarogyam.repo;

import com.aarogyam.model.UserSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface UserSessionRepository extends JpaRepository<UserSession, String> {
    @Modifying
    @Transactional
    @Query("update UserSession s set s.revoked = true, s.revokeReason = :reason where s.userId = :uid and s.revoked = false")
    int revokeAllForUser(@Param("uid") Long userId, @Param("reason") String reason);

    @Modifying
    @Transactional
    @Query("update UserSession s set s.revoked = true, s.revokeReason = :reason where s.jti = :jti and s.revoked = false")
    int revokeByJti(@Param("jti") String jti, @Param("reason") String reason);
}
