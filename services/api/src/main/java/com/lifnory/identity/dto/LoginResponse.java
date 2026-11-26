package com.lifnory.identity.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginResponse {
    private String accessToken;
    @Builder.Default
    private String tokenType = "Bearer";
    private long expiresIn;
    private UUID userId;
    private String email;
    private String fullName;
    private UUID vaultId;

    // 2FA Step-up fields (when mfaRequired == true, accessToken is null and challengeToken is populated)
    @Builder.Default
    private boolean mfaRequired = false;
    private String challengeToken;
}
