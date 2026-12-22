package com.krikbuzz.engagement.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "predictions")
@CompoundIndexes({
        @CompoundIndex(name = "idx_unique_user_over_pred",
                def = "{'matchId': 1, 'roundNumber': 1, 'innings': 1, 'over': 1, 'userId': 1}", unique = true),
        @CompoundIndex(name = "idx_pending_scoring",
                def = "{'matchId': 1, 'roundNumber': 1, 'innings': 1, 'over': 1, 'status': 1}")
})
public class PredictionDocument {
    @Id
    private String id;
    private String matchId;
    private int roundNumber;
    private int innings;
    private int over;
    private String userId;
    private String userName;
    private String bucket;
    private String status; // PENDING | SCORED
    private Integer actualRuns;
    private String actualBucket;
    private Integer pointsAwarded;
    private String outcome; // EXACT | ADJACENT | MISS
    private long createdAt;
    private Long scoredAt;

    public PredictionDocument() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public int getRoundNumber() { return roundNumber; }
    public void setRoundNumber(int roundNumber) { this.roundNumber = roundNumber; }
    public int getInnings() { return innings; }
    public void setInnings(int innings) { this.innings = innings; }
    public int getOver() { return over; }
    public void setOver(int over) { this.over = over; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getUserName() { return userName; }
    public void setUserName(String userName) { this.userName = userName; }
    public String getBucket() { return bucket; }
    public void setBucket(String bucket) { this.bucket = bucket; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getActualRuns() { return actualRuns; }
    public void setActualRuns(Integer actualRuns) { this.actualRuns = actualRuns; }
    public String getActualBucket() { return actualBucket; }
    public void setActualBucket(String actualBucket) { this.actualBucket = actualBucket; }
    public Integer getPointsAwarded() { return pointsAwarded; }
    public void setPointsAwarded(Integer pointsAwarded) { this.pointsAwarded = pointsAwarded; }
    public String getOutcome() { return outcome; }
    public void setOutcome(String outcome) { this.outcome = outcome; }
    public long getCreatedAt() { return createdAt; }
    public void setCreatedAt(long createdAt) { this.createdAt = createdAt; }
    public Long getScoredAt() { return scoredAt; }
    public void setScoredAt(Long scoredAt) { this.scoredAt = scoredAt; }
}
