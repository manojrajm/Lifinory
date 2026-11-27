package com.lifnory.audit.application;

import com.lifnory.audit.domain.AuditCategory;
import com.lifnory.audit.domain.SecurityAuditLog;
import com.lifnory.audit.dto.AuditLogDto;
import com.lifnory.audit.infrastructure.SecurityAuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuditLogService {

    private final SecurityAuditLogRepository auditLogRepository;

    @Transactional
    public void record(
            UUID userId,
            AuditCategory category,
            String action,
            String summary,
            String actorLabel,
            UUID resourceId,
            String ipAddress
    ) {
        if (userId == null) return;
        try {
            auditLogRepository.save(new SecurityAuditLog(
                    userId,
                    category,
                    action,
                    summary,
                    actorLabel,
                    resourceId,
                    ipAddress
            ));
        } catch (Exception ex) {
            log.warn("Non-fatal audit log write failure for action {}: {}", action, ex.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<AuditLogDto> listRecent(UUID userId, String categoryFilter) {
        List<SecurityAuditLog> rows;
        if (categoryFilter != null && !categoryFilter.isBlank() && !"ALL".equalsIgnoreCase(categoryFilter)) {
            AuditCategory category = AuditCategory.valueOf(categoryFilter.trim().toUpperCase());
            rows = auditLogRepository.findTop100ByUserIdAndCategoryOrderByCreatedAtDesc(userId, category);
        } else {
            rows = auditLogRepository.findTop100ByUserIdOrderByCreatedAtDesc(userId);
        }

        return rows.stream()
                .map(row -> new AuditLogDto(
                        row.getId(),
                        row.getCategory(),
                        row.getAction(),
                        row.getSummary(),
                        row.getActorLabel(),
                        row.getResourceId(),
                        row.getIpAddress(),
                        row.getCreatedAt()
                ))
                .toList();
    }
}
