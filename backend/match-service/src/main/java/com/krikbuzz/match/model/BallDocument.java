package com.krikbuzz.match.model;

import com.krikbuzz.common.model.BallEvent;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "balls")
@CompoundIndexes({
        @CompoundIndex(name = "idx_match_seq_unique", def = "{'matchId': 1, 'seq': 1}", unique = true),
        @CompoundIndex(name = "idx_match_round_seq", def = "{'matchId': 1, 'roundNumber': 1, 'seq': 1}"),
        @CompoundIndex(name = "idx_match_round_inn_over", def = "{'matchId': 1, 'roundNumber': 1, 'innings': 1, 'over': 1}")
})
public class BallDocument {
    @Id
    private String id;
    private long seq;
    private String matchId;
    private int roundNumber;
    private int innings;
    private int over;
    private int ballInOver;
    private String overLabel;
    private int runs;
    private int extraRuns;
    private int totalRuns;
    private String extraType;
    private boolean legal;
    private boolean wicket;
    private String wicketType;
    private String dismissedBatter;
    private String fielder;
    private String batter;
    private String nonStriker;
    private String bowler;
    private String battingTeam;
    private String bowlingTeam;
    private String badge;
    private String commentary;
    private String commentarySource;
    private int scoreAfter;
    private int wicketsAfter;
    private int legalBallsAfter;
    private String oversAfter;
    private double runRateAfter;
    private Integer target;
    private Integer runsNeeded;
    private Integer ballsRemaining;
    private Double requiredRunRate;
    private boolean freeHit;
    private boolean inningsEnded;
    private boolean matchEnded;
    private long ts;

    public BallDocument() {}

    public static BallDocument fromEvent(BallEvent e) {
        BallDocument d = new BallDocument();
        d.id = e.matchId() + ":" + e.seq();
        d.seq = e.seq();
        d.matchId = e.matchId();
        d.roundNumber = e.roundNumber();
        d.innings = e.innings();
        d.over = e.over();
        d.ballInOver = e.ballInOver();
        d.overLabel = e.overLabel();
        d.runs = e.runs();
        d.extraRuns = e.extraRuns();
        d.totalRuns = e.totalRuns();
        d.extraType = e.extraType();
        d.legal = e.legal();
        d.wicket = e.wicket();
        d.wicketType = e.wicketType();
        d.dismissedBatter = e.dismissedBatter();
        d.fielder = e.fielder();
        d.batter = e.batter();
        d.nonStriker = e.nonStriker();
        d.bowler = e.bowler();
        d.battingTeam = e.battingTeam();
        d.bowlingTeam = e.bowlingTeam();
        d.badge = e.badge();
        d.commentary = e.commentary();
        d.commentarySource = e.commentarySource();
        d.scoreAfter = e.scoreAfter();
        d.wicketsAfter = e.wicketsAfter();
        d.legalBallsAfter = e.legalBallsAfter();
        d.oversAfter = e.oversAfter();
        d.runRateAfter = e.runRateAfter();
        d.target = e.target();
        d.runsNeeded = e.runsNeeded();
        d.ballsRemaining = e.ballsRemaining();
        d.requiredRunRate = e.requiredRunRate();
        d.freeHit = e.freeHit();
        d.inningsEnded = e.inningsEnded();
        d.matchEnded = e.matchEnded();
        d.ts = e.ts();
        return d;
    }

    public BallEvent toEvent() {
        return new BallEvent(
                seq, matchId, roundNumber, innings, over, ballInOver, overLabel,
                runs, extraRuns, totalRuns, extraType, legal, wicket, wicketType,
                dismissedBatter, fielder, batter, nonStriker, bowler, battingTeam,
                bowlingTeam, badge, commentary, commentarySource, scoreAfter, wicketsAfter,
                legalBallsAfter, oversAfter, runRateAfter, target, runsNeeded,
                ballsRemaining, requiredRunRate, freeHit, inningsEnded, matchEnded, ts
        );
    }

    public String getId() { return id; }
    public long getSeq() { return seq; }
    public String getMatchId() { return matchId; }
    public int getRoundNumber() { return roundNumber; }
    public int getInnings() { return innings; }
    public int getOver() { return over; }
    public boolean isLegal() { return legal; }
    public String getCommentary() { return commentary; }
    public void setCommentary(String commentary) { this.commentary = commentary; }
    public String getCommentarySource() { return commentarySource; }
    public void setCommentarySource(String commentarySource) { this.commentarySource = commentarySource; }
}
