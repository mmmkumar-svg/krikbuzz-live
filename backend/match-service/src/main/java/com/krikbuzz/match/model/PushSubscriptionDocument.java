package com.krikbuzz.match.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.Map;

@Document(collection = "push_subscriptions")
public class PushSubscriptionDocument {
    @Id
    private String id;
    private String matchId;
    private String userId;
    private String endpoint;
    private Map<String, String> keys;
    private long createdAt;

    public PushSubscriptionDocument() {}

    public PushSubscriptionDocument(String id, String matchId, String userId, String endpoint, Map<String, String> keys) {
        this.id = id;
        this.matchId = matchId;
        this.userId = userId;
        this.endpoint = endpoint;
        this.keys = keys;
        this.createdAt = System.currentTimeMillis();
    }

    public String getId() { return id; }
    public String getMatchId() { return matchId; }
    public String getUserId() { return userId; }
    public String getEndpoint() { return endpoint; }
    public Map<String, String> getKeys() { return keys; }
    public long getCreatedAt() { return createdAt; }
}
