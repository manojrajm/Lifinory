package com.lifnory.notification.infrastructure;

import com.lifnory.notification.domain.UserPushToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserPushTokenRepository extends JpaRepository<UserPushToken, UUID> {

    List<UserPushToken> findByUserId(UUID userId);

    Optional<UserPushToken> findByExpoPushToken(String expoPushToken);

    void deleteByUserIdAndExpoPushToken(UUID userId, String expoPushToken);

    void deleteByExpoPushTokenIn(List<String> tokens);
}
