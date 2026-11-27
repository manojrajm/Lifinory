package com.lifnory.circle.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class HandoverScheduler {

    private final CircleService circleService;

    @Scheduled(fixedDelay = 60_000)
    public void evaluateDueEmergencyHandovers() {
        int promoted = circleService.promoteDueCountdownRequests();
        if (promoted > 0) {
            log.info("HandoverScheduler auto-released {} due emergency handover(s)", promoted);
        }
    }
}
