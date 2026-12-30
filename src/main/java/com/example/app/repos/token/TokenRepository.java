package com.example.app.repos.token;

import com.example.app.models.token.RefreshToken;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.*;

public interface TokenRepository extends JpaRepository<RefreshToken,UUID> {
    
    @Modifying
    @Query("delete from RefreshToken t where t.user.id = :userId")
    void deleteSessionsByUserId(@Param("userId") UUID userId);

    Optional<RefreshToken> findByTokenHash(String tokenHash);
    
    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select t from RefreshToken t join fetch t.user where t.id = :id")
    Optional<RefreshToken> findByIdForAuthentication(@Param("id") UUID id);
    
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from RefreshToken t join fetch t.user where t.id = :id")
    Optional<RefreshToken> findByIdForUpdate(@Param("id") UUID id);
}
