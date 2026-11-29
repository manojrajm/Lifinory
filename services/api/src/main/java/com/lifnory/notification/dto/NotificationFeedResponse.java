package com.lifnory.notification.dto;

import java.util.List;

public record NotificationFeedResponse(
        long unreadCount,
        List<AppNotificationDto> items
) {}
