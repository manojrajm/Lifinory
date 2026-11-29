package com.lifnory.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterPushTokenRequest(
        @NotBlank @Size(max = 255) String expoPushToken,
        @Size(max = 20) String platform
) {}
