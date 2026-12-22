package com.krikbuzz.match.config;

import com.krikbuzz.common.model.BallEvent;
import com.krikbuzz.match.model.BallDocument;
import com.krikbuzz.match.model.MatchCounterDocument;
import com.krikbuzz.match.model.MatchDocument;
import com.krikbuzz.match.service.BallEngineService;
import com.krikbuzz.common.model.TeamInfo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Seeds the always-live `demo` match (Australia vs India T20 Thriller at Wankhede)
 * plus a secondary showcase match `ipl-demo`.
 * Pre-seeds 1st innings (completed, 178/7) + 14.0 overs of 2nd innings chase so the
 * stadium dashboard, full scorecard, chase bar, and G2 innings summary are rich immediately on boot.
 */
@Component
public class MatchSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(MatchSeeder.class);

    private final MongoTemplate mongoTemplate;
    private final BallEngineService ballEngineService;

    public MatchSeeder(MongoTemplate mongoTemplate, BallEngineService ballEngineService) {
        this.mongoTemplate = mongoTemplate;
        this.ballEngineService = ballEngineService;
    }

    @Override
    public void run(String... args) {
        seedDemoMatch();
        seedSecondaryMatch();
        seedUpcomingAndResultMatches();
    }

    private void seedDemoMatch() {
        String matchId = "demo";
        if (mongoTemplate.exists(new Query(Criteria.where("_id").is(matchId)), MatchDocument.class)) {
            log.info("Match '{}' already exists — skipping seed.", matchId);
            return;
        }

        TeamInfo australia = new TeamInfo(
                "AUS", "Australia", "🇦🇺", "#F59E0B",
                List.of("Travis Head", "Mitchell Marsh", "Glenn Maxwell", "Josh Inglis",
                        "Marcus Stoinis", "Tim David", "Matthew Wade", "Pat Cummins",
                        "Mitchell Starc", "Adam Zampa", "Josh Hazlewood")
        );
        TeamInfo india = new TeamInfo(
                "IND", "India", "🇮🇳", "#1D4ED8",
                List.of("Rohit Sharma", "Yashasvi Jaiswal", "Virat Kohli", "Suryakumar Yadav",
                        "Rishabh Pant", "Hardik Pandya", "Ravindra Jadeja", "Axar Patel",
                        "Kuldeep Yadav", "Jasprit Bumrah", "Arshdeep Singh")
        );

        MatchDocument match = new MatchDocument();
        match.setId(matchId);
        match.setTitle("India vs Australia · 3rd T20I");
        match.setShortTitle("IND vs AUS");
        match.setSeries("Border-Gavaskar T20 Series 2026");
        match.setVenue("Wankhede Stadium, Mumbai");
        match.setFormat("T20");
        match.setMaxOvers(20);
        match.setStatus("LIVE");
        match.setToss("Australia won the toss and elected to bat");
        match.setRoundNumber(1);
        match.setTeamA(australia);
        match.setTeamB(india);
        match.setLastSeq(0);
        match.setUpdatedAt(System.currentTimeMillis());
        mongoTemplate.save(match);

        Random rng = new Random(20260401L);
        List<BallEvent> allBalls = new ArrayList<>();
        List<BallDocument> docsToInsert = new ArrayList<>();
        long seq = 0;

        // Seed full 1st innings (120 legal balls, AUS ~186/6 — strong competitive total)
        int[] inn1Pattern = {1, 4, 2, 1, 6, 0, 1, 4, 2, 1, 0, 4, 1, 2, 1, 6, 0, 2, 1, 4};
        for (int i = 0; i < 120; i++) {
            seq++;
            boolean wkt = (i == 22 || i == 47 || i == 71 || i == 93 || i == 108 || i == 117);
            int runs = wkt ? 0 : inn1Pattern[(i + rng.nextInt(2)) % inn1Pattern.length];
            BallEvent ev = ballEngineService.deliverDeterministicBallForSeed(match, allBalls, seq, runs, wkt, "NONE");
            allBalls.add(ev);
            docsToInsert.add(BallDocument.fromEvent(ev));
        }

        // Seed 14.0 overs of 2nd innings (84 legal balls, IND ~128/3 chasing — thrilling finish ahead, Over 15 OPEN!)
        int[] inn2Pattern = {1, 2, 0, 1, 4, 1, 0, 2, 1, 0, 1, 4, 0, 1, 2, 1, 0, 1};
        for (int i = 0; i < 84; i++) {
            seq++;
            boolean wkt = (i == 16 || i == 41 || i == 67);
            int runs = wkt ? 0 : inn2Pattern[(i + rng.nextInt(2)) % inn2Pattern.length];
            BallEvent ev = ballEngineService.deliverDeterministicBallForSeed(match, allBalls, seq, runs, wkt, "NONE");
            allBalls.add(ev);
            docsToInsert.add(BallDocument.fromEvent(ev));
        }

        mongoTemplate.insert(docsToInsert, BallDocument.class);
        match.setLastSeq(seq);
        mongoTemplate.save(match);
        mongoTemplate.upsert(
                new Query(Criteria.where("_id").is(matchId)),
                new Update().set("lastSeq", seq),
                MatchCounterDocument.class
        );

        // Seed 1st innings AI summary doc (G2) grounded in actual seeded stats
        int ausRuns = allBalls.stream().filter(b -> b.innings() == 1).mapToInt(BallEvent::totalRuns).sum();
        long ausWkts = allBalls.stream().filter(b -> b.innings() == 1 && b.wicket()).count();
        Map<String, Object> summaryDoc = new java.util.LinkedHashMap<>();
        summaryDoc.put("_id", matchId + ":r1:i1");
        summaryDoc.put("id", matchId + ":r1:i1");
        summaryDoc.put("matchId", matchId);
        summaryDoc.put("roundNumber", 1);
        summaryDoc.put("innings", 1);
        summaryDoc.put("battingTeam", "AUS");
        summaryDoc.put("runs", ausRuns);
        summaryDoc.put("wickets", (int) ausWkts);
        summaryDoc.put("overs", "20.0");
        summaryDoc.put("headline", "Australia posted " + ausRuns + "/" + ausWkts + " in 20.0 overs against India.");
        summaryDoc.put("highlights", List.of(
                "Australia finished at " + ausRuns + "/" + ausWkts + " after 20.0 overs (target " + (ausRuns + 1) + ").",
                "India picked up " + ausWkts + " wickets while keeping the scoring pressure on through the middle overs.",
                "All 20.0 overs completed cleanly, setting up a thrilling chase for India at Wankhede."
        ));
        summaryDoc.put("provider", "grounded-seed");
        summaryDoc.put("verified", true);
        summaryDoc.put("ts", System.currentTimeMillis());
        mongoTemplate.save(summaryDoc, "innings_summaries");
        log.info("Seeded live match '{}' with {} balls (AUS {}/{} vs IND chase at 14.0 overs).", matchId, seq, ausRuns, ausWkts);
    }

    private void seedSecondaryMatch() {
        String matchId = "ipl-demo";
        if (mongoTemplate.exists(new Query(Criteria.where("_id").is(matchId)), MatchDocument.class)) {
            return;
        }
        TeamInfo rcb = new TeamInfo(
                "RCB", "Royal Challengers", "🔴", "#DC2626",
                List.of("Virat Kohli", "Phil Salt", "Rajat Patidar", "Liam Livingstone",
                        "Jitesh Sharma", "Tim David", "Krunal Pandya", "Bhuvneshwar Kumar",
                        "Josh Hazlewood", "Yash Dayal", "Suyash Sharma")
        );
        TeamInfo csk = new TeamInfo(
                "CSK", "Super Kings", "🟡", "#D97706",
                List.of("Ruturaj Gaikwad", "Devon Conway", "Rahul Tripathi", "Shivam Dube",
                        "Ravindra Jadeja", "MS Dhoni", "Sam Curran", "Ravichandran Ashwin",
                        "Matheesha Pathirana", "Khaleel Ahmed", "Noor Ahmad")
        );
        MatchDocument match = new MatchDocument();
        match.setId(matchId);
        match.setTitle("Royal Challengers vs Super Kings");
        match.setShortTitle("RCB vs CSK");
        match.setSeries("Premier T20 Showcase 2026");
        match.setVenue("M. Chinnaswamy Stadium, Bengaluru");
        match.setFormat("T20");
        match.setMaxOvers(20);
        match.setStatus("LIVE");
        match.setToss("Royal Challengers won the toss and elected to bat");
        match.setRoundNumber(1);
        match.setTeamA(rcb);
        match.setTeamB(csk);
        match.setLastSeq(0);
        match.setUpdatedAt(System.currentTimeMillis());
        mongoTemplate.save(match);

        List<BallEvent> balls = new ArrayList<>();
        List<BallDocument> docs = new ArrayList<>();
        int[] pat = {4, 1, 0, 6, 1, 2, 1, 4, 0, 1, 2, 1};
        for (long s = 1; s <= 18; s++) {
            BallEvent ev = ballEngineService.deliverDeterministicBallForSeed(match, balls, s, pat[(int) (s % pat.length)], s == 14, "NONE");
            balls.add(ev);
            docs.add(BallDocument.fromEvent(ev));
        }
        mongoTemplate.insert(docs, BallDocument.class);
        match.setLastSeq(18);
        mongoTemplate.save(match);
        mongoTemplate.upsert(
                new Query(Criteria.where("_id").is(matchId)),
                new Update().set("lastSeq", 18L),
                MatchCounterDocument.class
        );
        log.info("Seeded secondary match '{}' with 18 balls.", matchId);
    }

    private void seedUpcomingAndResultMatches() {
        if (!mongoTemplate.exists(new Query(Criteria.where("_id").is("sa-nz-upcoming")), MatchDocument.class)) {
            MatchDocument upcoming = new MatchDocument();
            upcoming.setId("sa-nz-upcoming");
            upcoming.setTitle("South Africa vs New Zealand · 1st T20I");
            upcoming.setShortTitle("SA vs NZ");
            upcoming.setSeries("Southern Hemisphere T20 Cup 2026");
            upcoming.setVenue("Newlands, Cape Town");
            upcoming.setFormat("T20");
            upcoming.setMaxOvers(20);
            upcoming.setStatus("UPCOMING");
            upcoming.setToss("Starts tomorrow at 19:30 IST");
            upcoming.setRoundNumber(1);
            upcoming.setTeamA(new TeamInfo("SA", "South Africa", "🇿🇦", "#059669",
                    List.of("Quinton de Kock", "Reeza Hendricks", "Aiden Markram", "Heinrich Klaasen", "David Miller", "Tristan Stubbs", "Marco Jansen", "Keshav Maharaj", "Kagiso Rabada", "Anrich Nortje", "Tabraiz Shamsi")));
            upcoming.setTeamB(new TeamInfo("NZ", "New Zealand", "🇳🇿", "#0F172A",
                    List.of("Devon Conway", "Finn Allen", "Kane Williamson", "Rachin Ravindra", "Daryl Mitchell", "Glenn Phillips", "Mitchell Santner", "Matt Henry", "Trent Boult", "Lockie Ferguson", "Ish Sodhi")));
            upcoming.setLastSeq(0);
            upcoming.setUpdatedAt(System.currentTimeMillis());
            mongoTemplate.save(upcoming);
        }

        if (!mongoTemplate.exists(new Query(Criteria.where("_id").is("ind-eng-result")), MatchDocument.class)) {
            MatchDocument completed = new MatchDocument();
            completed.setId("ind-eng-result");
            completed.setTitle("India vs England · 2nd T20I");
            completed.setShortTitle("IND vs ENG");
            completed.setSeries("Champions T20 Series 2026");
            completed.setVenue("Eden Gardens, Kolkata");
            completed.setFormat("T20");
            completed.setMaxOvers(20);
            completed.setStatus("RESULT");
            completed.setToss("India won by 18 runs");
            completed.setRoundNumber(1);
            completed.setTeamA(new TeamInfo("IND", "India", "🇮🇳", "#1D4ED8",
                    List.of("Rohit Sharma", "Yashasvi Jaiswal", "Virat Kohli", "Suryakumar Yadav", "Hardik Pandya", "Rishabh Pant", "Ravindra Jadeja", "Axar Patel", "Kuldeep Yadav", "Jasprit Bumrah", "Arshdeep Singh")));
            completed.setTeamB(new TeamInfo("ENG", "England", "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "#DC2626",
                    List.of("Phil Salt", "Jos Buttler", "Will Jacks", "Jonny Bairstow", "Harry Brook", "Liam Livingstone", "Sam Curran", "Adil Rashid", "Jofra Archer", "Mark Wood", "Reece Topley")));
            completed.setLastSeq(0);
            completed.setUpdatedAt(System.currentTimeMillis() - 86_400_000L);
            mongoTemplate.save(completed);
        }
    }
}
