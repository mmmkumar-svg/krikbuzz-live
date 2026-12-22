package com.krikbuzz.match.scheduler;

import com.krikbuzz.match.service.BallEngineService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Always-live ball simulator driving match `demo` every <= 3 seconds (default 2500ms),
 * looping seamlessly forever with strictly monotonically increasing `seq`.
 */
@Component
public class BallSimulatorScheduler {
    private static final Logger log = LoggerFactory.getLogger(BallSimulatorScheduler.class);

    private final BallEngineService ballEngineService;
    private final boolean enabled;
    private final String demoMatchId;

    public BallSimulatorScheduler(
            BallEngineService ballEngineService,
            @Value("${krikbuzz.simulator.enabled:true}") boolean enabled,
            @Value("${krikbuzz.simulator.demo-match-id:demo}") String demoMatchId
    ) {
        this.ballEngineService = ballEngineService;
        this.enabled = enabled;
        this.demoMatchId = demoMatchId;
    }

    @Scheduled(fixedDelayString = "${krikbuzz.simulator.interval-ms:2500}", initialDelay = 3000)
    public void tick() {
        if (!enabled) return;
        try {
            BallEngineService.DeliveryResult result = ballEngineService.deliverNextBall(demoMatchId, null, true);
            if (result.created() && result.ball() != null) {
                log.debug("Simulated ball match={} seq={} over={} score={}/{} ({})",
                        demoMatchId, result.ball().seq(), result.ball().overLabel(),
                        result.ball().scoreAfter(), result.ball().wicketsAfter(), result.ball().badge());
            }
        } catch (Exception ex) {
            log.warn("Simulator tick skipped for match={}: {}", demoMatchId, ex.getMessage());
        }
    }
}
