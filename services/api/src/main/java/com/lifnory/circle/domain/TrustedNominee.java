package com.lifnory.circle.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "trusted_nominees")
@Getter
@Setter
@NoArgsConstructor
public class TrustedNominee {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @Column(name = "owner_user_id", nullable = false)
    private UUID ownerUserId;

    @Column(name = "owner_vault_id", nullable = false)
    private UUID ownerVaultId;

    @Column(name = "nominee_user_id")
    private UUID nomineeUserId;

    @Column(name = "nominee_email", length = 320)
    private String nomineeEmail;

    @Column(name = "nominee_phone_e164", length = 20)
    private String nomineePhoneE164;

    @Column(name = "nominee_name", nullable = false, length = 160)
    private String nomineeName;

    @Column(name = "relationship", nullable = false, length = 60)
    private String relationship;

    @Column(name = "allowed_category_ids_csv", nullable = false, columnDefinition = "TEXT")
    private String allowedCategoryIdsCsv;

    @Column(name = "delay_hours", nullable = false)
    private int delayHours = 48;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private NomineeStatus status = NomineeStatus.PENDING;

    @Column(name = "invite_token", nullable = false, unique = true, length = 64)
    private String inviteToken;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public List<UUID> parsedAllowedCategoryIds() {
        if (allowedCategoryIdsCsv == null || allowedCategoryIdsCsv.isBlank()) {
            return List.of();
        }
        return Arrays.stream(allowedCategoryIdsCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(UUID::fromString)
                .toList();
    }
}
