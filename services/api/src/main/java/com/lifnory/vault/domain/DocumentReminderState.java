package com.lifnory.vault.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "document_reminder_states")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentReminderState {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Column(name = "snoozed_until")
    private LocalDate snoozedUntil;

    @Column(name = "lead_days_csv", nullable = false, length = 40)
    @Builder.Default
    private String leadDaysCsv = "30,7,1,0";

    @Column(name = "alert_hour", nullable = false)
    @Builder.Default
    private int alertHour = 9;

    @Column(name = "alert_minute", nullable = false)
    @Builder.Default
    private int alertMinute = 0;

    @Column(name = "muted", nullable = false)
    @Builder.Default
    private boolean muted = false;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
