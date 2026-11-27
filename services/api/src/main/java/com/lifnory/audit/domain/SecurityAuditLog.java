package com.lifnory.audit.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "security_audit_logs")
@Getter
@Setter
@NoArgsConstructor
public class SecurityAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 30)
    private AuditCategory category;

    @Column(name = "action", nullable = false, length = 80)
    private String action;

    @Column(name = "summary", nullable = false)
    private String summary;

    @Column(name = "actor_label", length = 160)
    private String actorLabel;

    @Column(name = "resource_id")
    private UUID resourceId;

    @Column(name = "ip_address", length = 64)
    private String ipAddress;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public SecurityAuditLog(
            UUID userId,
            AuditCategory category,
            String action,
            String summary,
            String actorLabel,
            UUID resourceId,
            String ipAddress
    ) {
        this.userId = userId;
        this.category = category;
        this.action = action;
        this.summary = summary;
        this.actorLabel = actorLabel;
        this.resourceId = resourceId;
        this.ipAddress = ipAddress;
        this.createdAt = Instant.now();
    }
}
