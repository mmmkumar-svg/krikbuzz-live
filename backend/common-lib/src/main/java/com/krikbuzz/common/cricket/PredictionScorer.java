package com.krikbuzz.common.cricket;

import java.util.Set;

/**
 * Pure domain rules for over-runs predictions:
 * - Buckets: "0-5" (index 0), "6-10" (index 1), "11+" (index 2)
 * - Exact bucket match: +10 points
 * - Adjacent bucket match: +3 points
 * - Otherwise: 0 points
 */
public final class PredictionScorer {
    public static final String BUCKET_LOW = "0-5";
    public static final String BUCKET_MID = "6-10";
    public static final String BUCKET_HIGH = "11+";

    public static final Set<String> VALID_BUCKETS = Set.of(BUCKET_LOW, BUCKET_MID, BUCKET_HIGH);

    public static final int EXACT_POINTS = 10;
    public static final int ADJACENT_POINTS = 3;

    private PredictionScorer() {}

    public static boolean isValidBucket(String bucket) {
        return bucket != null && VALID_BUCKETS.contains(bucket.trim());
    }

    public static String normalizeBucket(String bucket) {
        if (bucket == null) return "";
        String b = bucket.trim().replace("–", "-").replace(" ", "");
        if ("0-5".equals(b)) return BUCKET_LOW;
        if ("6-10".equals(b)) return BUCKET_MID;
        if ("11+".equals(b)) return BUCKET_HIGH;
        return b;
    }

    public static int bucketIndex(String bucket) {
        return switch (normalizeBucket(bucket)) {
            case BUCKET_LOW -> 0;
            case BUCKET_MID -> 1;
            case BUCKET_HIGH -> 2;
            default -> throw new IllegalArgumentException("Invalid prediction bucket: " + bucket);
        };
    }

    public static String bucketForRuns(int runsInOver) {
        if (runsInOver <= 5) return BUCKET_LOW;
        if (runsInOver <= 10) return BUCKET_MID;
        return BUCKET_HIGH;
    }

    public static ScoreResult score(String predictedBucket, int actualRuns) {
        String actualBucket = bucketForRuns(actualRuns);
        int predictedIdx = bucketIndex(predictedBucket);
        int actualIdx = bucketIndex(actualBucket);
        int diff = Math.abs(predictedIdx - actualIdx);
        if (diff == 0) {
            return new ScoreResult(actualBucket, EXACT_POINTS, "EXACT");
        }
        if (diff == 1) {
            return new ScoreResult(actualBucket, ADJACENT_POINTS, "ADJACENT");
        }
        return new ScoreResult(actualBucket, 0, "MISS");
    }

    public record ScoreResult(String actualBucket, int points, String outcome) {}
}
