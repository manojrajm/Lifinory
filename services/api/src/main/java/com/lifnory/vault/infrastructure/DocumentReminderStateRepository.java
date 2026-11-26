package com.lifnory.vault.infrastructure;

import com.lifnory.vault.domain.DocumentReminderState;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DocumentReminderStateRepository extends JpaRepository<DocumentReminderState, UUID> {
    List<DocumentReminderState> findByUserId(UUID userId);
    Optional<DocumentReminderState> findByUserIdAndDocumentId(UUID userId, UUID documentId);
}
