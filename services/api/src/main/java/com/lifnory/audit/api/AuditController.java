package com.lifnory.audit.api;

import com.lifnory.audit.application.AuditLogService;
import com.lifnory.audit.dto.AuditLogDto;
import com.lifnory.shared.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/security/audit")
@RequiredArgsConstructor
public class AuditController {

    private final AuditLogService auditLogService;

    @GetMapping
    public ResponseEntity<List<AuditLogDto>> listAuditEvents(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String category
    ) {
        return ResponseEntity.ok(auditLogService.listRecent(principal.userId(), category));
    }
}
