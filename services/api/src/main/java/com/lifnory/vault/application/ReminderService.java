package com.lifnory.vault.application;

import com.lifnory.shared.exception.BadRequestException;
import com.lifnory.vault.domain.*;
import com.lifnory.vault.dto.*;
import com.lifnory.vault.infrastructure.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Unifies auto-synced Vault document expiries with custom user reminders,
 * computes compliance health metrics, and manages snooze/renew/recurring rollovers.
 */
@Service
@RequiredArgsConstructor
public class ReminderService {

    private final VaultReminderRepository reminderRepository;
    private final DocumentReminderStateRepository docStateRepository;
    private final DocumentRepository documentRepository;
    private final VaultCategoryRepository categoryRepository;

    @Transactional
    public ReminderFeedResponse getReminderFeed(UUID userId, UUID vaultId) {
        LocalDate today = LocalDate.now();

        Map<UUID, VaultCategory> categoriesById = categoryRepository
                .findByVaultIdOrderByIsSystemDescNameAsc(vaultId)
                .stream()
                .collect(Collectors.toMap(VaultCategory::getId, c -> c));

        Map<UUID, Document> docsById = documentRepository
                .findByVaultIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(vaultId, DocumentStatus.ACTIVE)
                .stream()
                .collect(Collectors.toMap(Document::getId, d -> d));

        Map<UUID, DocumentReminderState> docStates = docStateRepository.findByUserId(userId)
                .stream()
                .collect(Collectors.toMap(DocumentReminderState::getDocumentId, s -> s));

        List<ReminderItemResponse> items = new ArrayList<>();

        // 1. Auto-synced Document Expiries
        for (Document doc : docsById.values()) {
            if (doc.getExpiryDate() == null) continue;
            DocumentReminderState state = docStates.get(doc.getId());
            if (state != null && state.isMuted()) continue;

            LocalDate snoozedUntil = state != null ? state.getSnoozedUntil() : null;
            boolean currentlySnoozed = snoozedUntil != null && snoozedUntil.isAfter(today);
            String status = currentlySnoozed ? ReminderStatus.SNOOZED.name() : ReminderStatus.ACTIVE.name();

            VaultCategory cat = doc.getCategoryId() != null ? categoriesById.get(doc.getCategoryId()) : null;
            long daysRemaining = ChronoUnit.DAYS.between(today, doc.getExpiryDate());
            String urgency = classifyUrgency(daysRemaining, false);

            items.add(new ReminderItemResponse(
                    "doc-" + doc.getId(),
                    "DOCUMENT",
                    doc.getId(),
                    null,
                    doc.getDisplayName(),
                    doc.getDocumentType(),
                    cat != null ? cat.getName() : "Vault Document",
                    cat != null ? cat.getSlug() : "general",
                    doc.getExpiryDate(),
                    daysRemaining,
                    urgency,
                    ReminderRecurrence.NONE.name(),
                    parseLeadDays(state != null ? state.getLeadDaysCsv() : "30,7,1,0"),
                    state != null ? state.getAlertHour() : 9,
                    state != null ? state.getAlertMinute() : 0,
                    status,
                    currentlySnoozed ? snoozedUntil : null,
                    null
            ));
        }

        // 2. Custom Sovereign Reminders
        List<VaultReminder> customReminders = reminderRepository.findByUserIdAndVaultIdOrderByDueDateAsc(userId, vaultId);
        for (VaultReminder rem : customReminders) {
            if (rem.getStatus() == ReminderStatus.SNOOZED
                    && rem.getSnoozedUntil() != null
                    && !rem.getSnoozedUntil().isAfter(today)) {
                rem.setStatus(ReminderStatus.ACTIVE);
                rem.setSnoozedUntil(null);
                reminderRepository.save(rem);
            }

            Document linkedDoc = rem.getDocumentId() != null ? docsById.get(rem.getDocumentId()) : null;
            VaultCategory cat = linkedDoc != null && linkedDoc.getCategoryId() != null
                    ? categoriesById.get(linkedDoc.getCategoryId())
                    : null;

            long daysRemaining = ChronoUnit.DAYS.between(today, rem.getDueDate());
            boolean completed = rem.getStatus() == ReminderStatus.COMPLETED;
            String urgency = classifyUrgency(daysRemaining, completed);

            items.add(new ReminderItemResponse(
                    "rem-" + rem.getId(),
                    "CUSTOM",
                    rem.getDocumentId(),
                    rem.getId(),
                    rem.getTitle(),
                    linkedDoc != null ? "Linked: " + linkedDoc.getDisplayName() : rem.getNotes(),
                    cat != null ? cat.getName() : (linkedDoc != null ? "Linked Document" : "Custom Reminder"),
                    cat != null ? cat.getSlug() : "custom",
                    rem.getDueDate(),
                    daysRemaining,
                    urgency,
                    rem.getRecurrence().name(),
                    parseLeadDays(rem.getLeadDaysCsv()),
                    rem.getAlertHour(),
                    rem.getAlertMinute(),
                    rem.getStatus().name(),
                    rem.getSnoozedUntil(),
                    rem.getCompletedAt()
            ));
        }

        // Sort: Active by dueDate asc, Completed at bottom by completedAt desc
        items.sort((a, b) -> {
            boolean aComp = "COMPLETED".equals(a.status());
            boolean bComp = "COMPLETED".equals(b.status());
            if (aComp != bComp) return aComp ? 1 : -1;
            return a.dueDate().compareTo(b.dueDate());
        });

        int totalActive = 0;
        int overdue = 0;
        int due7 = 0;
        int due30 = 0;
        int healthy = 0;
        int urgentBadge = 0;

        for (ReminderItemResponse item : items) {
            if ("COMPLETED".equals(item.status())) continue;
            totalActive++;
            long d = item.daysRemaining();
            boolean snoozed = "SNOOZED".equals(item.status());

            if (d < 0) {
                overdue++;
                if (!snoozed) urgentBadge++;
            } else if (d <= 7) {
                due7++;
                if (!snoozed) urgentBadge++;
            } else if (d <= 30) {
                due30++;
            } else {
                healthy++;
            }
        }

        int compliance = 100;
        if (totalActive > 0) {
            double penalty = ((overdue * 1.0) + (due7 * 0.45)) / totalActive;
            compliance = Math.max(0, Math.min(100, (int) Math.round((1.0 - penalty) * 100.0)));
        }

        return new ReminderFeedResponse(
                compliance,
                totalActive,
                overdue,
                due7,
                due30,
                healthy,
                urgentBadge,
                items
        );
    }

    @Transactional
    public VaultReminder createReminder(UUID userId, UUID vaultId, CreateReminderRequest req) {
        if (req.documentId() != null) {
            documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(req.documentId(), vaultId)
                    .orElseThrow(() -> new BadRequestException("Linked document not found in your vault."));
        }

        VaultReminder reminder = VaultReminder.builder()
                .userId(userId)
                .vaultId(vaultId)
                .documentId(req.documentId())
                .title(req.title().trim())
                .notes(req.notes() != null && !req.notes().isBlank() ? req.notes().trim() : null)
                .dueDate(req.dueDate())
                .recurrence(req.recurrence() != null ? req.recurrence() : ReminderRecurrence.NONE)
                .leadDaysCsv(serializeLeadDays(req.leadDays()))
                .alertHour(req.alertHour() != null ? req.alertHour() : 9)
                .alertMinute(req.alertMinute() != null ? req.alertMinute() : 0)
                .status(ReminderStatus.ACTIVE)
                .build();

        return reminderRepository.save(reminder);
    }

    @Transactional
    public VaultReminder updateReminder(UUID userId, UUID vaultId, UUID reminderId, UpdateReminderRequest req) {
        VaultReminder reminder = reminderRepository.findByIdAndUserIdAndVaultId(reminderId, userId, vaultId)
                .orElseThrow(() -> new BadRequestException("Reminder not found."));

        if (req.title() != null && !req.title().isBlank()) {
            reminder.setTitle(req.title().trim());
        }
        if (req.notes() != null) {
            reminder.setNotes(req.notes().isBlank() ? null : req.notes().trim());
        }
        if (req.dueDate() != null) {
            reminder.setDueDate(req.dueDate());
            reminder.setStatus(ReminderStatus.ACTIVE);
            reminder.setSnoozedUntil(null);
        }
        if (req.documentId() != null) {
            documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(req.documentId(), vaultId)
                    .orElseThrow(() -> new BadRequestException("Linked document not found."));
            reminder.setDocumentId(req.documentId());
        }
        if (req.recurrence() != null) {
            reminder.setRecurrence(req.recurrence());
        }
        if (req.leadDays() != null) {
            reminder.setLeadDaysCsv(serializeLeadDays(req.leadDays()));
        }
        if (req.alertHour() != null) {
            reminder.setAlertHour(req.alertHour());
        }
        if (req.alertMinute() != null) {
            reminder.setAlertMinute(req.alertMinute());
        }

        return reminderRepository.save(reminder);
    }

    @Transactional
    public void completeCustomReminder(UUID userId, UUID vaultId, UUID reminderId) {
        VaultReminder reminder = reminderRepository.findByIdAndUserIdAndVaultId(reminderId, userId, vaultId)
                .orElseThrow(() -> new BadRequestException("Reminder not found."));

        if (reminder.getRecurrence() == ReminderRecurrence.MONTHLY) {
            reminder.setDueDate(reminder.getDueDate().plusMonths(1));
            reminder.setStatus(ReminderStatus.ACTIVE);
            reminder.setSnoozedUntil(null);
        } else if (reminder.getRecurrence() == ReminderRecurrence.YEARLY) {
            reminder.setDueDate(reminder.getDueDate().plusYears(1));
            reminder.setStatus(ReminderStatus.ACTIVE);
            reminder.setSnoozedUntil(null);
        } else {
            reminder.setStatus(ReminderStatus.COMPLETED);
            reminder.setCompletedAt(Instant.now());
            reminder.setSnoozedUntil(null);
        }
        reminderRepository.save(reminder);
    }

    @Transactional
    public void snoozeCustomReminder(UUID userId, UUID vaultId, UUID reminderId, int days) {
        VaultReminder reminder = reminderRepository.findByIdAndUserIdAndVaultId(reminderId, userId, vaultId)
                .orElseThrow(() -> new BadRequestException("Reminder not found."));
        reminder.setStatus(ReminderStatus.SNOOZED);
        reminder.setSnoozedUntil(LocalDate.now().plusDays(days));
        reminderRepository.save(reminder);
    }

    @Transactional
    public void deleteCustomReminder(UUID userId, UUID vaultId, UUID reminderId) {
        VaultReminder reminder = reminderRepository.findByIdAndUserIdAndVaultId(reminderId, userId, vaultId)
                .orElseThrow(() -> new BadRequestException("Reminder not found."));
        reminderRepository.delete(reminder);
    }

    @Transactional
    public void snoozeDocumentReminder(UUID userId, UUID vaultId, UUID documentId, int days) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, vaultId)
                .orElseThrow(() -> new BadRequestException("Document not found."));
        DocumentReminderState state = docStateRepository.findByUserIdAndDocumentId(userId, doc.getId())
                .orElseGet(() -> DocumentReminderState.builder()
                        .userId(userId)
                        .documentId(doc.getId())
                        .build());
        state.setSnoozedUntil(LocalDate.now().plusDays(days));
        docStateRepository.save(state);
    }

    @Transactional
    public void renewDocumentExpiry(UUID userId, UUID vaultId, UUID documentId, LocalDate newExpiryDate) {
        Document doc = documentRepository.findByIdAndVaultIdAndDeletedAtIsNull(documentId, vaultId)
                .orElseThrow(() -> new BadRequestException("Document not found."));
        doc.setExpiryDate(newExpiryDate);
        doc.setUpdatedAt(Instant.now());
        documentRepository.save(doc);

        docStateRepository.findByUserIdAndDocumentId(userId, doc.getId()).ifPresent(state -> {
            state.setSnoozedUntil(null);
            state.setMuted(false);
            docStateRepository.save(state);
        });
    }

    private static String classifyUrgency(long daysRemaining, boolean completed) {
        if (completed) return "COMPLETED";
        if (daysRemaining < 0) return "OVERDUE";
        if (daysRemaining <= 7) return "CRITICAL";
        if (daysRemaining <= 30) return "UPCOMING";
        return "SCHEDULED";
    }

    private static List<Integer> parseLeadDays(String csv) {
        if (csv == null || csv.isBlank()) return List.of(30, 7, 1, 0);
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .map(Integer::parseInt)
                .distinct()
                .sorted(Comparator.reverseOrder())
                .toList();
    }

    private static String serializeLeadDays(List<Integer> leadDays) {
        if (leadDays == null || leadDays.isEmpty()) return "30,7,1,0";
        return leadDays.stream()
                .filter(Objects::nonNull)
                .filter(d -> d >= 0 && d <= 365)
                .distinct()
                .sorted(Comparator.reverseOrder())
                .map(String::valueOf)
                .collect(Collectors.joining(","));
    }
}
