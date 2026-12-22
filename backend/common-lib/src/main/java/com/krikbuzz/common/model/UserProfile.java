package com.krikbuzz.common.model;

public record UserProfile(
        String id,
        String email,
        String name,
        Role role
) {}
