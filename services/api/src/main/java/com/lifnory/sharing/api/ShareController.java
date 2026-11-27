package com.lifnory.sharing.api;

import com.lifnory.shared.security.UserPrincipal;
import com.lifnory.sharing.application.SharingService;
import com.lifnory.sharing.dto.CreateShareLinkRequest;
import com.lifnory.sharing.dto.ShareLinkDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/shares")
@RequiredArgsConstructor
public class ShareController {

    private final SharingService sharingService;

    @PostMapping
    public ResponseEntity<ShareLinkDto> createShareLink(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateShareLinkRequest request,
            HttpServletRequest httpRequest
    ) {
        ShareLinkDto created = sharingService.createShareLink(
                principal.userId(),
                principal.vaultId(),
                request,
                resolveShareBaseUrl(httpRequest),
                resolveClientIp(httpRequest)
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<ShareLinkDto>> listShares(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(sharingService.listMyShares(principal.userId(), resolveShareBaseUrl(httpRequest)));
    }

    @PostMapping("/{shareId}/revoke")
    public ResponseEntity<ShareLinkDto> revokeShare(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID shareId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(sharingService.revokeShareLink(
                principal.userId(),
                shareId,
                resolveShareBaseUrl(httpRequest),
                resolveClientIp(httpRequest)
        ));
    }

    private String resolveShareBaseUrl(HttpServletRequest req) {
        if (req == null) return "http://localhost:8085";
        String scheme = req.getScheme();
        String host = req.getServerName();
        int port = req.getServerPort();
        boolean isDefault = ("http".equalsIgnoreCase(scheme) && port == 80)
                || ("https".equalsIgnoreCase(scheme) && port == 443);
        return isDefault ? scheme + "://" + host : scheme + "://" + host + ":" + port;
    }

    private String resolveClientIp(HttpServletRequest req) {
        if (req == null) return null;
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
