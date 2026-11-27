package com.lifnory.circle.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record RequestHandoverPayload(
        @NotNull(message = "Nominee link id is required")
        UUID nomineeLinkId,

        @NotBlank(message = "Please specify an emergency reason")
        @Size(max = 600)
        String reason
) {}
