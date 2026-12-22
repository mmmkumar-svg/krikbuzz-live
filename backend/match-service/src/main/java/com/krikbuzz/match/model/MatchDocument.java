package com.krikbuzz.match.model;

import com.krikbuzz.common.model.TeamInfo;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "matches")
public class MatchDocument {
    @Id
    private String id;
    private String title;
    private String shortTitle;
    private String series;
    private String venue;
    private String format;
    private int maxOvers;
    private String status;
    private String toss;
    private int roundNumber;
    private TeamInfo teamA;
    private TeamInfo teamB;
    private long lastSeq;
    private int matchCompleteTicks;
    private long updatedAt;

    public MatchDocument() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getShortTitle() { return shortTitle; }
    public void setShortTitle(String shortTitle) { this.shortTitle = shortTitle; }
    public String getSeries() { return series; }
    public void setSeries(String series) { this.series = series; }
    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }
    public String getFormat() { return format; }
    public void setFormat(String format) { this.format = format; }
    public int getMaxOvers() { return maxOvers; }
    public void setMaxOvers(int maxOvers) { this.maxOvers = maxOvers; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getToss() { return toss; }
    public void setToss(String toss) { this.toss = toss; }
    public int getRoundNumber() { return roundNumber; }
    public void setRoundNumber(int roundNumber) { this.roundNumber = roundNumber; }
    public TeamInfo getTeamA() { return teamA; }
    public void setTeamA(TeamInfo teamA) { this.teamA = teamA; }
    public TeamInfo getTeamB() { return teamB; }
    public void setTeamB(TeamInfo teamB) { this.teamB = teamB; }
    public long getLastSeq() { return lastSeq; }
    public void setLastSeq(long lastSeq) { this.lastSeq = lastSeq; }
    public int getMatchCompleteTicks() { return matchCompleteTicks; }
    public void setMatchCompleteTicks(int matchCompleteTicks) { this.matchCompleteTicks = matchCompleteTicks; }
    public long getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(long updatedAt) { this.updatedAt = updatedAt; }
}
