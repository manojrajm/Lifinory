package com.lifnory.identity.api;

import com.lifnory.identity.application.SecurityRecoveryService;
import com.lifnory.identity.dto.*;
import com.lifnory.shared.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Manages Two-Factor Authentication (TOTP Authenticator + Single-Use Backup Codes).
 */
@RestController
@RequestMapping("/api/v1/users/me/2fa")
@RequiredArgsConstructor
public class MfaController {

    private final SecurityRecoveryService securityRecoveryService;

    @PostMapping("/setup")
    public ResponseEntity<MfaSetupResponse> initiateSetup(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MfaSetupRequest request
    ) {
        return ResponseEntity.ok(
                securityRecoveryService.initiateTotpSetup(principal.userId(), request.currentPassword())
        );
    }

    @PostMapping("/enable")
    public ResponseEntity<MfaEnableResponse> enable(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MfaEnableRequest request
    ) {
        return ResponseEntity.ok(
                securityRecoveryService.enableTotp(principal.userId(), request.code())
        );
    }

    @PostMapping("/disable")
    public ResponseEntity<MessageResponse> disable(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MfaDisableRequest request
    ) {
        securityRecoveryService.disableTotp(principal.userId(), request.currentPassword(), request.code());
        return ResponseEntity.ok(new MessageResponse("Two-Factor Authentication disabled."));
    }

    @PostMapping("/backup-codes/regenerate")
    public ResponseEntity<Map<String, List<String>>> regenerateBackupCodes(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MfaDisableRequest request
    ) {
        List<String> codes = securityRecoveryService.regenerateBackupCodes(
                principal.userId(),
                request.currentPassword(),
                request.code()
        );
        return ResponseEntity.ok(Map.of("backupCodes", codes));
    }
}
