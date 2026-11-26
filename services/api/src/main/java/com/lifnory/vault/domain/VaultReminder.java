package com.lifnory.vault.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "vault_reminders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VaultReminder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "vault_id", nullable = false)
    private UUID vaultId;

    @Column(name = "document_id")
    private UUID documentId;

    @Column(name = "title", nullable = false, length = 160)
    private String title;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "alert_hour", nullable = false)
    @Builder.Default
    private int alertHour = 9;

    @Column(name = "alert_minute", nullable = false)
    @Builder.Default
    private int alertMinute = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "recurrence", nullable = false, length = 20)
    @Builder.Default
    private ReminderRecurrence recurrence = ReminderRecurrence.NONE;

    @Column(name = "lead_days_csv", nullable = false, length = 40)
    @Builder.Default
    private String leadDaysCsv = "30,7,1,0";

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private ReminderStatus status = ReminderStatus.ACTIVE;

    @Column(name = "snoozed_until")
    private LocalDate snoozedUntil;

    @Column(name = "completed_at")
    private Instant completedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
