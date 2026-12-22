package com.krikbuzz.engagement.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "leaderboard_entries")
@CompoundIndex(name = "idx_lb_sort", def = "{'matchId': 1, 'points': -1, 'exactHits': -1, 'updatedAt': 1}")
public class LeaderboardDocument {
    @Id
    private String id; // matchId:userId
    private String matchId;
    private String userId;
    private String name;
    private int points;
    private int exactHits;
    private int adjacentHits;
    private int totalPredictions;
    private int streak;
    private long updatedAt;

    public LeaderboardDocument() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getPoints() { return points; }
    public void setPoints(int points) { this.points = points; }
    public int getExactHits() { return exactHits; }
    public void setExactHits(int exactHits) { this.exactHits = exactHits; }
    public int getAdjacentHits() { return adjacentHits; }
    public void setAdjacentHits(int adjacentHits) { this.adjacentHits = adjacentHits; }
    public int getTotalPredictions() { return totalPredictions; }
    public void setTotalPredictions(int totalPredictions) { this.totalPredictions = totalPredictions; }
    public int getStreak() { return streak; }
    public void setStreak(int streak) { this.streak = streak; }
    public long getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(long updatedAt) { this.updatedAt = updatedAt; }
}
