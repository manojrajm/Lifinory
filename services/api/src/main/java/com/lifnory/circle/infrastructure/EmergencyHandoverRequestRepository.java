package com.lifnory.circle.infrastructure;

import com.lifnory.circle.domain.EmergencyHandoverRequest;
import com.lifnory.circle.domain.HandoverStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmergencyHandoverRequestRepository extends JpaRepository<EmergencyHandoverRequest, UUID> {

    List<EmergencyHandoverRequest> findByOwnerUserIdAndStatusOrderByRequestedAtDesc(UUID ownerUserId, HandoverStatus status);

    Optional<EmergencyHandoverRequest> findFirstByNomineeLinkIdOrderByRequestedAtDesc(UUID nomineeLinkId);

    Optional<EmergencyHandoverRequest> findFirstByNomineeLinkIdAndStatusOrderByRequestedAtDesc(UUID nomineeLinkId, HandoverStatus status);

    List<EmergencyHandoverRequest> findByStatusAndReleaseAtLessThanEqual(HandoverStatus status, Instant threshold);
}
