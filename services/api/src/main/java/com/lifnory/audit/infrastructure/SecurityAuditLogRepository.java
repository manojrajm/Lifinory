package com.lifnory.audit.infrastructure;

import com.lifnory.audit.domain.AuditCategory;
import com.lifnory.audit.domain.SecurityAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SecurityAuditLogRepository extends JpaRepository<SecurityAuditLog, UUID> {

    List<SecurityAuditLog> findTop100ByUserIdOrderByCreatedAtDesc(UUID userId);

    List<SecurityAuditLog> findTop100ByUserIdAndCategoryOrderByCreatedAtDesc(UUID userId, AuditCategory category);
}
