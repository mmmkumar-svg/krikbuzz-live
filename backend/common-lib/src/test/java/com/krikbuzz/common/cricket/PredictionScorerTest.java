package com.krikbuzz.common.cricket;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PredictionScorerTest {

    @Test
    void scoresExactAdjacentAndMissBuckets() {
        assertEquals(10, PredictionScorer.score("0-5", 0).points());
        assertEquals(10, PredictionScorer.score("0-5", 5).points());
        assertEquals(3, PredictionScorer.score("0-5", 6).points());
        assertEquals(0, PredictionScorer.score("0-5", 11).points());

        assertEquals(3, PredictionScorer.score("6-10", 4).points());
        assertEquals(10, PredictionScorer.score("6-10", 10).points());
        assertEquals(3, PredictionScorer.score("6-10", 15).points());

        assertEquals(0, PredictionScorer.score("11+", 3).points());
        assertEquals(3, PredictionScorer.score("11+", 8).points());
        assertEquals(10, PredictionScorer.score("11+", 18).points());
    }

    @Test
    void validatesBucketsStrictly() {
        assertTrue(PredictionScorer.isValidBucket("0-5"));
        assertTrue(PredictionScorer.isValidBucket("6-10"));
        assertTrue(PredictionScorer.isValidBucket("11+"));
        assertFalse(PredictionScorer.isValidBucket("12-20"));
        assertEquals("0-5", PredictionScorer.normalizeBucket("0–5"));
    }
}
