package com.krikbuzz.engagement.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.stereotype.Component;

@Component
public class PredictionScoringListener implements MessageListener {
    private static final Logger log = LoggerFactory.getLogger(PredictionScoringListener.class);

    private final ObjectMapper objectMapper;
    private final PredictionScoringService scoringService;

    public PredictionScoringListener(ObjectMapper objectMapper, PredictionScoringService scoringService) {
        this.objectMapper = objectMapper;
        this.scoringService = scoringService;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            JsonNode root = objectMapper.readTree(message.getBody());
            if (!"ball".equals(root.path("type").asText())) return;
            JsonNode ball = root.path("ball");
            if (ball.isMissingNode()) return;
            String matchId = root.path("matchId").asText();
            boolean legal = ball.path("legal").asBoolean();
            int legalAfter = ball.path("legalBallsAfter").asInt();
            boolean inningsEnded = ball.path("inningsEnded").asBoolean();
            if ((legal && legalAfter % 6 == 0) || inningsEnded) {
                scoringService.scoreCompletedOvers(matchId);
            }
        } catch (Exception ex) {
            log.debug("Scoring listener ignored message: {}", ex.getMessage());
        }
    }
}
