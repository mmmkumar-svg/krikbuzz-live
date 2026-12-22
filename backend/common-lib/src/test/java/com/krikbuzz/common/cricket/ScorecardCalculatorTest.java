package com.krikbuzz.common.cricket;

import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.common.model.ScoreboardSnapshot;
import com.krikbuzz.common.model.TeamInfo;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ScorecardCalculatorTest {

    private final TeamInfo teamA = new TeamInfo("IND", "India", "🇮🇳", "#1D4ED8",
            List.of("Rohit Sharma", "Virat Kohli", "Suryakumar Yadav", "Hardik Pandya", "Rishabh Pant",
                    "Ravindra Jadeja", "Axar Patel", "Kuldeep Yadav", "Jasprit Bumrah", "Arshdeep Singh", "Mohammed Siraj"));
    private final TeamInfo teamB = new TeamInfo("AUS", "Australia", "🇦🇺", "#F59E0B",
            List.of("Travis Head", "Mitchell Marsh", "Glenn Maxwell", "Josh Inglis", "Marcus Stoinis",
                    "Tim David", "Matthew Wade", "Pat Cummins", "Mitchell Starc", "Adam Zampa", "Josh Hazlewood"));

    @Test
    void countsOnlyLegalBallsInOversAndComputesExactRunRate() {
        List<BallEvent> balls = List.of(
                ball(1, 1, 1, 4, 0, "NONE", true, false, null, "Rohit Sharma", "Virat Kohli", "Mitchell Starc"),
                ball(2, 1, 1, 0, 1, "WIDE", false, false, null, "Rohit Sharma", "Virat Kohli", "Mitchell Starc"),
                ball(3, 1, 1, 1, 1, "NO_BALL", false, false, null, "Rohit Sharma", "Virat Kohli", "Mitchell Starc"),
                ball(4, 1, 1, 6, 0, "NONE", true, false, null, "Virat Kohli", "Rohit Sharma", "Mitchell Starc"),
                ball(5, 1, 1, 0, 0, "NONE", true, true, "RUN OUT", "Virat Kohli", "Rohit Sharma", "Mitchell Starc")
        );
        ScoreboardSnapshot sb = ScorecardCalculator.calculate("demo", 1, 20, teamA, teamB, balls, 5);

        assertEquals(13, sb.runs()); // 4 + 1 + 2 + 6 + 0
        assertEquals(1, sb.wickets());
        assertEquals(3, sb.legalBalls()); // WIDE and NO_BALL excluded!
        assertEquals("0.3", sb.overs());
        assertEquals(26.0, sb.runRate()); // 13 * 6 / 3 = 26.0
        assertEquals(2, sb.extrasTotal()); // 1 wide + 1 no-ball
        // Run out MUST NOT be credited to bowler wickets
        assertEquals(0, sb.bowlingTable().get(0).wickets());
        assertEquals(13, sb.bowlingTable().get(0).runs());
        assertEquals("0.3", sb.bowlingTable().get(0).overs());
    }

    @Test
    void tracksCompletedOverAndUnlocksNextOver() {
        List<BallEvent> balls = List.of(
                ball(1, 1, 1, 1, 0, "NONE", true, false, null, "Rohit Sharma", "Virat Kohli", "Pat Cummins"),
                ball(2, 1, 1, 1, 0, "NONE", true, false, null, "Virat Kohli", "Rohit Sharma", "Pat Cummins"),
                ball(3, 1, 1, 2, 0, "NONE", true, false, null, "Rohit Sharma", "Virat Kohli", "Pat Cummins"),
                ball(4, 1, 1, 4, 0, "NONE", true, false, null, "Rohit Sharma", "Virat Kohli", "Pat Cummins"),
                ball(5, 1, 1, 0, 0, "NONE", true, false, null, "Rohit Sharma", "Virat Kohli", "Pat Cummins"),
                ball(6, 1, 1, 0, 0, "NONE", true, false, null, "Rohit Sharma", "Virat Kohli", "Pat Cummins")
        );
        ScoreboardSnapshot sb = ScorecardCalculator.calculate("demo", 1, 20, teamA, teamB, balls, 6);
        assertEquals(8, sb.runs());
        assertEquals("1.0", sb.overs());
        assertEquals(2, sb.currentOver());
        assertFalse(sb.overInProgress());
        assertTrue(sb.currentOverBalls().isEmpty());
    }

    private BallEvent ball(long seq, int inn, int over, int runs, int extra, String extraType,
                           boolean legal, boolean wkt, String wt, String bat, String nonStriker, String bowl) {
        return new BallEvent(seq, "demo", 1, inn, over, 1, over + ".1", runs, extra, runs + extra,
                extraType, legal, wkt, wt, wkt ? bat : null, null, bat, nonStriker, bowl,
                "IND", "AUS", null, "", "test", 0, 0, 0, "0.0", 0.0, null, null, null, null,
                false, false, false, System.currentTimeMillis());
    }
}
