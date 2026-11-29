package com.lifnory.notification.application;

import com.lifnory.notification.domain.AppNotification;
import com.lifnory.notification.domain.UserPushToken;
import com.lifnory.notification.dto.AppNotificationDto;
import com.lifnory.notification.dto.NotificationFeedResponse;
import com.lifnory.notification.infrastructure.AppNotificationRepository;
import com.lifnory.notification.infrastructure.UserPushTokenRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private static final URI EXPO_PUSH_ENDPOINT = URI.create("https://exp.host/--/api/v2/push/send");

    private final AppNotificationRepository notificationRepository;
    private final UserPushTokenRepository pushTokenRepository;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    @Transactional
    public void registerPushToken(UUID userId, String rawToken, String platform) {
        if (userId == null || rawToken == null || rawToken.isBlank()) {
            return;
        }
        String token = rawToken.trim();
        if (!token.startsWith("ExponentPushToken[") && !token.startsWith("ExpoPushToken[")) {
            return;
        }
        String normalizedPlatform = (platform != null && !platform.isBlank())
                ? platform.trim().toLowerCase(Locale.ROOT)
                : "android";

        Instant now = Instant.now();
        UserPushToken entity = pushTokenRepository.findByExpoPushToken(token)
                .orElseGet(UserPushToken::new);
        entity.setUserId(userId);
        entity.setExpoPushToken(token);
        entity.setPlatform(normalizedPlatform);
        if (entity.getCreatedAt() == null) {
            entity.setCreatedAt(now);
        }
        entity.setUpdatedAt(now);
        pushTokenRepository.save(entity);
    }

    @Transactional
    public void unregisterPushToken(UUID userId, String rawToken) {
        if (userId == null || rawToken == null || rawToken.isBlank()) {
            return;
        }
        pushTokenRepository.deleteByUserIdAndExpoPushToken(userId, rawToken.trim());
    }

    /**
     * Persists an in-app notification for the target user and dispatches an async Expo Push alert
     * to all registered devices for that account.
     */
    @Transactional
    public void notifyUser(
            UUID targetUserId,
            String type,
            String title,
            String body,
            String targetRoute,
            UUID resourceId
    ) {
        if (targetUserId == null) {
            return;
        }

        AppNotification notification = new AppNotification();
        notification.setUserId(targetUserId);
        notification.setType(type);
        notification.setTitle(title);
        notification.setBody(body);
        notification.setTargetRoute(targetRoute);
        notification.setResourceId(resourceId);
        notification.setRead(false);
        notification.setCreatedAt(Instant.now());
        AppNotification saved = notificationRepository.save(notification);

        List<String> tokens = pushTokenRepository.findByUserId(targetUserId).stream()
                .map(UserPushToken::getExpoPushToken)
                .distinct()
                .toList();

        if (!tokens.isEmpty()) {
            dispatchExpoPushAsync(tokens, saved.getId(), type, title, body, targetRoute, resourceId);
        }
    }

    @Transactional(readOnly = true)
    public NotificationFeedResponse listNotifications(UUID userId) {
        long unread = notificationRepository.countByUserIdAndReadFalse(userId);
        List<AppNotificationDto> items = notificationRepository.findTop40ByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(n -> new AppNotificationDto(
                        n.getId(),
                        n.getType(),
                        n.getTitle(),
                        n.getBody(),
                        n.getTargetRoute(),
                        n.getResourceId(),
                        n.isRead(),
                        n.getCreatedAt()
                ))
                .toList();
        return new NotificationFeedResponse(unread, items);
    }

    @Transactional
    public void markRead(UUID userId, UUID notificationId) {
        notificationRepository.findByIdAndUserId(notificationId, userId).ifPresent(n -> {
            if (!n.isRead()) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        });
    }

    @Transactional
    public void markAllRead(UUID userId) {
        notificationRepository.markAllReadByUserId(userId);
    }

    @Async
    protected void dispatchExpoPushAsync(
            List<String> tokens,
            UUID notificationId,
            String type,
            String title,
            String body,
            String targetRoute,
            UUID resourceId
    ) {
        try {
            List<Map<String, Object>> payloads = new ArrayList<>(tokens.size());
            Map<String, Object> data = new HashMap<>();
            data.put("notificationId", notificationId.toString());
            data.put("type", type);
            if (targetRoute != null) data.put("targetRoute", targetRoute);
            if (resourceId != null) data.put("resourceId", resourceId.toString());

            for (String token : tokens) {
                Map<String, Object> msg = new LinkedHashMap<>();
                msg.put("to", token);
                msg.put("title", title);
                msg.put("body", body);
                msg.put("sound", "default");
                msg.put("priority", "high");
                msg.put("channelId", "lifnory-expiry-alerts");
                msg.put("data", data);
                payloads.add(msg);
            }

            String json = objectMapper.writeValueAsString(payloads);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(EXPO_PUSH_ENDPOINT)
                    .timeout(Duration.ofSeconds(10))
                    .header("Accept", "application/json")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                pruneInvalidTokens(tokens, response.body());
            } else {
                log.warn("Expo push delivery failed with HTTP {}: {}", response.statusCode(), response.body());
            }
        } catch (Exception e) {
            log.warn("Failed to dispatch Expo push notification: {}", e.getMessage());
        }
    }

    private void pruneInvalidTokens(List<String> sentTokens, String responseBody) {
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode dataArr = root.get("data");
            if (dataArr == null || !dataArr.isArray()) return;

            List<String> deadTokens = new ArrayList<>();
            for (int i = 0; i < dataArr.size() && i < sentTokens.size(); i++) {
                JsonNode ticket = dataArr.get(i);
                JsonNode details = ticket.get("details");
                if (details != null && details.has("error")
                        && "DeviceNotRegistered".equals(details.get("error").asText())) {
                    deadTokens.add(sentTokens.get(i));
                }
            }
            if (!deadTokens.isEmpty()) {
                pushTokenRepository.deleteByExpoPushTokenIn(deadTokens);
            }
        } catch (Exception ignored) {}
    }
}
