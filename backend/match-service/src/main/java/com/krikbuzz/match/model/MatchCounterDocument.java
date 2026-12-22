package com.krikbuzz.match.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "match_counters")
public class MatchCounterDocument {
    @Id
    private String id;
    private long lastSeq;

    public MatchCounterDocument() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public long getLastSeq() { return lastSeq; }
    public void setLastSeq(long lastSeq) { this.lastSeq = lastSeq; }
}
