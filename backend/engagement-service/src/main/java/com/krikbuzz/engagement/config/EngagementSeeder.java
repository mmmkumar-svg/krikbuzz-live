package com.krikbuzz.engagement.config;

import com.krikbuzz.engagement.model.ChatMessageDocument;
import com.krikbuzz.engagement.model.LeaderboardDocument;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Seeds initial fan leaderboard and lively sample chat so the podium and fan chat
 * look rich immediately on first visit.
 */
@Component
public class EngagementSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(EngagementSeeder.class);
    private final MongoTemplate mongoTemplate;

    public EngagementSeeder(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public void run(String... args) {
        if (mongoTemplate.count(new Query(Criteria.where("matchId").is("demo")), LeaderboardDocument.class) == 0) {
            long now = System.currentTimeMillis();
            List<Object[]> seeds = List.of(
                    new Object[]{"seed-arjun", "Arjun Mehta", 46, 4, 2, 7, 3},
                    new Object[]{"seed-priya", "Priya Sharma", 39, 3, 3, 7, 2},
                    new Object[]{"seed-rohan", "Rohan Verma", 33, 3, 1, 6, 1},
                    new Object[]{"seed-ananya", "Ananya Iyer", 26, 2, 2, 6, 2},
                    new Object[]{"seed-kabir", "Kabir Nair", 20, 2, 0, 5, 0},
                    new Object[]{"seed-sneha", "Sneha Patel", 16, 1, 2, 5, 1}
            );
            for (int i = 0; i < seeds.size(); i++) {
                Object[] s = seeds.get(i);
                LeaderboardDocument d = new LeaderboardDocument();
                d.setId("demo:" + s[0]);
                d.setMatchId("demo");
                d.setUserId((String) s[0]);
                d.setName((String) s[1]);
                d.setPoints((int) s[2]);
                d.setExactHits((int) s[3]);
                d.setAdjacentHits((int) s[4]);
                d.setTotalPredictions((int) s[5]);
                d.setStreak((int) s[6]);
                d.setUpdatedAt(now - (1000L * (seeds.size() - i)));
                mongoTemplate.save(d);
            }
            log.info("Seeded demo leaderboard entries.");
        }

        if (mongoTemplate.count(new Query(Criteria.where("matchId").is("demo")), ChatMessageDocument.class) == 0) {
            long now = System.currentTimeMillis();
            List<String[]> msgs = List.of(
                    new String[]{"seed-arjun", "Arjun Mehta", "What a chase at Wankhede! Blue wave in full voice today 🇮🇳🔥"},
                    new String[]{"seed-priya", "Priya Sharma", "Over 15 is going to be HUGE — locking my 11+ prediction right now!"},
                    new String[]{"seed-rohan", "Rohan Verma", "Required run rate is still super manageable with wickets in hand."}
            );
            long seq = 0;
            for (String[] m : msgs) {
                seq++;
                ChatMessageDocument d = new ChatMessageDocument();
                d.setId("demo:chat:" + seq);
                d.setChatSeq(seq);
                d.setMatchId("demo");
                d.setUserId(m[0]);
                d.setUserName(m[1]);
                d.setUserRole("fan");
                d.setText(m[2]);
                d.setModerationProvider("grounded-seed");
                d.setTs(now - (msgs.size() - seq) * 25_000L);
                mongoTemplate.save(d);
            }
            mongoTemplate.save(
                    new org.bson.Document("_id", "chat:demo").append("lastSeq", seq),
                    "match_counters"
            );
            log.info("Seeded demo fan chat messages.");
        }
    }
}
