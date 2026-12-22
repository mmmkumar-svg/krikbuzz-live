package com.krikbuzz.engagement.model;

import com.krikbuzz.common.model.ChatMessageDto;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "chat_messages")
@CompoundIndex(name = "idx_chat_match_seq", def = "{'matchId': 1, 'chatSeq': 1}")
public class ChatMessageDocument {
    @Id
    private String id;
    private long chatSeq;
    private String matchId;
    private String userId;
    private String userName;
    private String userRole;
    private String text;
    private String moderationProvider;
    private long ts;

    public ChatMessageDocument() {}

    public ChatMessageDto toDto() {
        return new ChatMessageDto(id, chatSeq, matchId, userId, userName, userRole, text, moderationProvider, ts);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public long getChatSeq() { return chatSeq; }
    public void setChatSeq(long chatSeq) { this.chatSeq = chatSeq; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getUserName() { return userName; }
    public void setUserName(String userName) { this.userName = userName; }
    public String getUserRole() { return userRole; }
    public void setUserRole(String userRole) { this.userRole = userRole; }
    public String getText() { return text; }
    public void setText(String text) { this.text = text; }
    public String getModerationProvider() { return moderationProvider; }
    public void setModerationProvider(String moderationProvider) { this.moderationProvider = moderationProvider; }
    public long getTs() { return ts; }
    public void setTs(long ts) { this.ts = ts; }
}
