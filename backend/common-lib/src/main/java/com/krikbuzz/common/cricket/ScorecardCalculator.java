package com.krikbuzz.common.cricket;

import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.ScoreboardSnapshot;
import com.krikbuzz.common.model.ScoreboardSnapshot.BallBadge;
import com.krikbuzz.common.model.ScoreboardSnapshot.BatterRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.BowlerRow;
import com.krikbuzz.common.model.ScoreboardSnapshot.FallOfWicket;
import com.krikbuzz.common.model.ScoreboardSnapshot.InningsScoreSummary;
import com.krikbuzz.common.model.ScoreboardSnapshot.PartnershipStat;
import com.krikbuzz.common.model.TeamInfo;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Pure, deterministic ball-by-ball cricket scorecard calculator.
 * Enforces exact cricket accounting:
 *  - Overs count ONLY legal deliveries (WIDE and NO_BALL do NOT increment legal balls).
 *  - Run rate uses exact legalBalls / 6.0 rounded HALF_UP to 2 decimals.
 *  - Batter balls faced: increments on legal balls AND no-balls; NOT on wides.
 *  - Batter runs: excludes extras (wides, no-ball penalty, byes, leg-byes).
 *  - Bowler runs conceded: includes batter runs + wides + no-balls; excludes byes & leg-byes.
 *  - Bowler wickets: excludes run outs.
 */
public final class ScorecardCalculator {

    private ScorecardCalculator() {}

    public static String formatOvers(int legalBalls) {
        return (legalBalls / 6) + "." + (legalBalls % 6);
    }

    public static double round2(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return 0.0;
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    public static double runRate(int runs, int legalBalls) {
        if (legalBalls <= 0) return 0.0;
        return round2((runs * 6.0) / legalBalls);
    }

    public static double strikeRate(int runs, int balls) {
        if (balls <= 0) return 0.0;
        return round2((runs * 100.0) / balls);
    }

    public static double economy(int runs, int legalBalls) {
        if (legalBalls <= 0) return 0.0;
        return round2((runs * 6.0) / legalBalls);
    }

    public static ScoreboardSnapshot calculate(
            String matchId,
            int roundNumber,
            int maxOvers,
            TeamInfo teamA,
            TeamInfo teamB,
            List<BallEvent> roundBalls,
            long lastSeq
    ) {
        List<BallEvent> ordered = roundBalls == null ? List.of() : roundBalls.stream()
                .sorted(Comparator.comparingLong(BallEvent::seq))
                .toList();

        List<BallEvent> firstBalls = ordered.stream().filter(b -> b.innings() == 1).toList();
        List<BallEvent> secondBalls = ordered.stream().filter(b -> b.innings() == 2).toList();

        InningsCalc inn1 = computeInnings(1, maxOvers, teamA, teamB, firstBalls, null);
        Integer target = inn1.complete ? inn1.runs + 1 : null;
        InningsCalc inn2 = secondBalls.isEmpty() && !inn1.complete
                ? null
                : computeInnings(2, maxOvers, teamB, teamA, secondBalls, target);

        boolean showingSecond = inn1.complete || !secondBalls.isEmpty();
        InningsCalc active = showingSecond ? (inn2 != null ? inn2 : computeInnings(2, maxOvers, teamB, teamA, List.of(), target)) : inn1;

        Integer runsNeeded = null;
        Integer ballsRemaining = null;
        Double reqRate = null;
        double chasePct = 0.0;

        if (showingSecond && target != null) {
            int maxBalls = maxOvers * 6;
            runsNeeded = Math.max(0, target - active.runs);
            ballsRemaining = Math.max(0, maxBalls - active.legalBalls);
            reqRate = ballsRemaining > 0 ? round2((runsNeeded * 6.0) / ballsRemaining) : 0.0;
            chasePct = target > 0 ? Math.min(100.0, round2((active.runs * 100.0) / target)) : 100.0;
        } else if (!showingSecond) {
            int maxBalls = maxOvers * 6;
            chasePct = maxBalls > 0 ? Math.min(100.0, round2((active.legalBalls * 100.0) / maxBalls)) : 0.0;
        }

        boolean matchComplete = false;
        String resultText = null;
        String statusText;

        if (inn2 != null && inn2.complete && target != null) {
            matchComplete = true;
            if (inn2.runs >= target) {
                int wktsLeft = Math.max(0, 10 - inn2.wickets);
                resultText = teamB.name() + " won by " + wktsLeft + (wktsLeft == 1 ? " wicket" : " wickets");
            } else if (inn2.runs == target - 1) {
                resultText = "Match tied (" + teamA.name() + " & " + teamB.name() + " level on " + inn2.runs + ")";
            } else {
                int margin = (target - 1) - inn2.runs;
                resultText = teamA.name() + " won by " + margin + (margin == 1 ? " run" : " runs");
            }
            statusText = resultText;
        } else if (showingSecond && target != null) {
            statusText = teamB.code() + " need " + runsNeeded + " runs in " + ballsRemaining + " balls";
        } else if (inn1.complete) {
            statusText = "Innings break · Target " + target;
        } else {
            statusText = "1st Innings · " + teamA.name() + " batting";
        }

        int currentOver;
        boolean overInProgress;
        if (active.complete) {
            currentOver = (active.legalBalls + 5) / 6;
            overInProgress = false;
        } else if (active.legalBalls == 0 && active.currentOverBalls.isEmpty()) {
            currentOver = 1;
            overInProgress = false;
        } else if (active.legalBalls % 6 == 0 && active.currentOverBalls.isEmpty()) {
            currentOver = (active.legalBalls / 6) + 1;
            overInProgress = false;
        } else {
            currentOver = (active.legalBalls / 6) + 1;
            overInProgress = true;
        }

        return new ScoreboardSnapshot(
                matchId,
                roundNumber,
                active.innings,
                maxOvers,
                active.battingTeam,
                active.bowlingTeam,
                active.runs,
                active.wickets,
                active.legalBalls,
                formatOvers(active.legalBalls),
                runRate(active.runs, active.legalBalls),
                target,
                runsNeeded,
                ballsRemaining,
                reqRate,
                chasePct,
                currentOver,
                overInProgress,
                active.striker,
                active.nonStriker,
                active.currentBowler,
                active.extrasTotal,
                active.wides,
                active.noBalls,
                active.byes,
                active.legByes,
                active.partnership,
                active.battingTable,
                active.bowlingTable,
                active.fallOfWickets,
                active.currentOverBalls,
                inn1.toSummary(),
                inn2 == null ? null : inn2.toSummary(),
                active.complete,
                matchComplete,
                statusText,
                resultText,
                lastSeq,
                System.currentTimeMillis()
        );
    }

    private static InningsCalc computeInnings(
            int innings,
            int maxOvers,
            TeamInfo battingTeam,
            TeamInfo bowlingTeam,
            List<BallEvent> balls,
            Integer target
    ) {
        Map<String, BatterAcc> batters = new LinkedHashMap<>();
        Map<String, BowlerAcc> bowlers = new LinkedHashMap<>();
        List<FallOfWicket> fow = new ArrayList<>();
        List<BallBadge> currentOverBalls = new ArrayList<>();

        int totalRuns = 0;
        int wickets = 0;
        int legalBalls = 0;
        int wides = 0;
        int noBalls = 0;
        int byes = 0;
        int legByes = 0;
        int overRuns = 0;
        int overLegalBalls = 0;
        String currentBowlerName = bowlingTeam.playingXI().get(bowlingTeam.playingXI().size() - 1);
        String striker = battingTeam.playingXI().get(0);
        String nonStriker = battingTeam.playingXI().get(1);
        int nextBatterIdx = 2;
        int partnershipRuns = 0;
        int partnershipBalls = 0;
        String lastBowlerForMaiden = null;

        batters.computeIfAbsent(striker, BatterAcc::new).batting = true;
        batters.computeIfAbsent(nonStriker, BatterAcc::new).batting = true;

        int maxBalls = maxOvers * 6;

        for (BallEvent b : balls) {
            if (b.over() > 0 && b.legal() && overLegalBalls == 0 && !currentOverBalls.isEmpty()) {
                // safety guard
                currentOverBalls.clear();
            }

            String batterName = b.batter() != null ? b.batter() : striker;
            String nonStrikerName = b.nonStriker() != null ? b.nonStriker() : nonStriker;
            String bowlerName = b.bowler() != null ? b.bowler() : currentBowlerName;

            BatterAcc bat = batters.computeIfAbsent(batterName, BatterAcc::new);
            batters.computeIfAbsent(nonStrikerName, BatterAcc::new);
            bat.batting = true;

            BowlerAcc bowl = bowlers.computeIfAbsent(bowlerName, BowlerAcc::new);
            currentBowlerName = bowlerName;
            lastBowlerForMaiden = bowlerName;
            striker = batterName;
            nonStriker = nonStrikerName;

            String extraType = b.extraType() == null ? "NONE" : b.extraType().toUpperCase();
            int extraRuns = b.extraRuns();
            int batRuns = b.runs();
            int ballTotal = b.totalRuns() > 0 ? b.totalRuns() : (batRuns + extraRuns);

            totalRuns += ballTotal;
            partnershipRuns += ballTotal;

            switch (extraType) {
                case "WIDE" -> {
                    wides += extraRuns;
                    bowl.wides += extraRuns;
                    bowl.runs += ballTotal;
                    overRuns += ballTotal;
                }
                case "NO_BALL" -> {
                    noBalls += extraRuns;
                    bowl.noBalls += 1;
                    bowl.runs += ballTotal;
                    bat.runs += batRuns;
                    bat.balls += 1;
                    if (batRuns == 4) bat.fours++;
                    if (batRuns == 6) bat.sixes++;
                    partnershipBalls += 1;
                    overRuns += ballTotal;
                }
                case "BYE" -> {
                    byes += extraRuns;
                    bat.balls += 1;
                    partnershipBalls += 1;
                }
                case "LEG_BYE" -> {
                    legByes += extraRuns;
                    bat.balls += 1;
                    partnershipBalls += 1;
                }
                default -> {
                    bat.runs += batRuns;
                    bat.balls += 1;
                    if (batRuns == 4) bat.fours++;
                    if (batRuns == 6) bat.sixes++;
                    bowl.runs += batRuns;
                    overRuns += batRuns;
                    partnershipBalls += 1;
                }
            }

            if (b.legal()) {
                legalBalls++;
                bowl.legalBalls++;
                overLegalBalls++;
            }

            String badge = b.badge() != null ? b.badge() : deriveBadge(b);
            currentOverBalls.add(new BallBadge(b.seq(), badge, ballTotal, b.wicket(), b.legal(), extraType));

            if (b.wicket()) {
                wickets++;
                String dismissed = b.dismissedBatter() != null ? b.dismissedBatter() : batterName;
                BatterAcc outBat = batters.computeIfAbsent(dismissed, BatterAcc::new);
                outBat.out = true;
                outBat.batting = false;
                outBat.dismissal = formatDismissal(b.wicketType(), bowlerName, b.fielder());
                if (!"RUN OUT".equalsIgnoreCase(b.wicketType())) {
                    bowl.wickets++;
                }
                fow.add(new FallOfWicket(wickets, dismissed, totalRuns, formatOvers(legalBalls), b.seq()));
                partnershipRuns = 0;
                partnershipBalls = 0;
                if (nextBatterIdx < battingTeam.playingXI().size()) {
                    String nextBatter = battingTeam.playingXI().get(nextBatterIdx++);
                    batters.computeIfAbsent(nextBatter, BatterAcc::new).batting = true;
                    if (dismissed.equals(striker)) {
                        striker = nextBatter;
                    } else {
                        nonStriker = nextBatter;
                    }
                }
            }

            // Strike rotation for odd batter runs (or odd total bye/legbye/wide extra runs excluding 1-run wide penalty)
            int runsForRotation = switch (extraType) {
                case "BYE", "LEG_BYE" -> extraRuns;
                case "WIDE" -> Math.max(0, extraRuns - 1);
                default -> batRuns;
            };
            if (runsForRotation % 2 == 1) {
                String tmp = striker;
                striker = nonStriker;
                nonStriker = tmp;
            }

            if (b.legal() && overLegalBalls == 6) {
                if (overRuns == 0 && lastBowlerForMaiden != null) {
                    bowlers.computeIfAbsent(lastBowlerForMaiden, BowlerAcc::new).maidens++;
                }
                // Swap strike at end of over
                String tmp = striker;
                striker = nonStriker;
                nonStriker = tmp;
                overRuns = 0;
                overLegalBalls = 0;
                currentOverBalls = new ArrayList<>();
            }
        }

        boolean complete = wickets >= 10
                || legalBalls >= maxBalls
                || (target != null && totalRuns >= target)
                || balls.stream().anyMatch(BallEvent::inningsEnded);

        final String finalStriker = striker;
        final String finalNonStriker = nonStriker;
        List<BatterRow> battingRows = batters.values().stream()
                .map(ba -> new BatterRow(
                        ba.name, ba.runs, ba.balls, ba.fours, ba.sixes,
                        strikeRate(ba.runs, ba.balls), ba.out,
                        ba.out ? ba.dismissal : "not out",
                        !complete && ba.name.equals(finalStriker),
                        !complete && !ba.out && (ba.name.equals(finalStriker) || ba.name.equals(finalNonStriker))
                ))
                .toList();

        final String finalBowler = currentBowlerName;
        List<BowlerRow> bowlingRows = bowlers.values().stream()
                .map(bo -> new BowlerRow(
                        bo.name, bo.legalBalls, formatOvers(bo.legalBalls),
                        bo.maidens, bo.runs, bo.wickets, economy(bo.runs, bo.legalBalls),
                        bo.wides, bo.noBalls,
                        !complete && bo.name.equals(finalBowler)
                ))
                .toList();

        int extrasTotal = wides + noBalls + byes + legByes;
        return new InningsCalc(
                innings, battingTeam, bowlingTeam, totalRuns, wickets, legalBalls,
                extrasTotal, wides, noBalls, byes, legByes,
                striker, nonStriker, currentBowlerName,
                new PartnershipStat(finalStriker, finalNonStriker, partnershipRuns, partnershipBalls),
                battingRows, bowlingRows, fow, currentOverBalls, complete
        );
    }

    public static String deriveBadge(BallEvent b) {
        if (b.wicket()) return "W";
        String et = b.extraType() == null ? "NONE" : b.extraType().toUpperCase();
        if ("WIDE".equals(et)) return b.extraRuns() > 1 ? b.extraRuns() + "WD" : "WD";
        if ("NO_BALL".equals(et)) return b.runs() > 0 ? b.runs() + "NB" : "NB";
        if ("BYE".equals(et)) return b.extraRuns() + "B";
        if ("LEG_BYE".equals(et)) return b.extraRuns() + "LB";
        return String.valueOf(b.runs());
    }

    private static String formatDismissal(String wicketType, String bowler, String fielder) {
        String wt = wicketType == null ? "BOWLED" : wicketType.toUpperCase();
        return switch (wt) {
            case "CAUGHT" -> (fielder != null ? "c " + fielder + " " : "c & ") + "b " + bowler;
            case "LBW" -> "lbw b " + bowler;
            case "STUMPED" -> "st " + (fielder != null ? fielder + " " : "") + "b " + bowler;
            case "RUN OUT" -> "run out" + (fielder != null ? " (" + fielder + ")" : "");
            default -> "b " + bowler;
        };
    }

    private static final class BatterAcc {
        final String name;
        int runs, balls, fours, sixes;
        boolean out, batting;
        String dismissal;
        BatterAcc(String name) { this.name = name; }
    }

    private static final class BowlerAcc {
        final String name;
        int legalBalls, maidens, runs, wickets, wides, noBalls;
        BowlerAcc(String name) { this.name = name; }
    }

    private record InningsCalc(
            int innings, TeamInfo battingTeam, TeamInfo bowlingTeam,
            int runs, int wickets, int legalBalls,
            int extrasTotal, int wides, int noBalls, int byes, int legByes,
            String striker, String nonStriker, String currentBowler,
            PartnershipStat partnership, List<BatterRow> battingTable,
            List<BowlerRow> bowlingTable, List<FallOfWicket> fallOfWickets,
            List<BallBadge> currentOverBalls, boolean complete
    ) {
        InningsScoreSummary toSummary() {
            BatterRow top = battingTable.stream()
                    .max(Comparator.comparingInt(BatterRow::runs).thenComparing(Comparator.comparingInt(BatterRow::balls).reversed()))
                    .orElse(null);
            BowlerRow best = bowlingTable.stream()
                    .max(Comparator.comparingInt(BowlerRow::wickets).thenComparing(Comparator.comparingInt(BowlerRow::runs).reversed()))
                    .orElse(null);
            return new InningsScoreSummary(
                    innings, battingTeam, bowlingTeam, runs, wickets, legalBalls,
                    formatOvers(legalBalls), runRate(runs, legalBalls),
                    extrasTotal, wides, noBalls, byes, legByes,
                    battingTable, bowlingTable, fallOfWickets,
                    top != null ? top.name() : null,
                    top != null ? top.runs() : 0,
                    best != null ? best.name() : null,
                    best != null ? best.wickets() : 0,
                    best != null ? best.runs() : 0,
                    complete
            );
        }
    }
}
