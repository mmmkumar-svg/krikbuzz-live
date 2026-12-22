package com.krikbuzz.common.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum Role {
    FAN("fan"),
    ADMIN("admin");

    private final String value;

    Role(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static Role fromValue(String raw) {
        if (raw == null) return FAN;
        return switch (raw.trim().toLowerCase()) {
            case "admin" -> ADMIN;
            default -> FAN;
        };
    }

    public boolean isAdmin() {
        return this == ADMIN;
    }
}
