package com.krikbuzz.match.dto;

/**
 * Optional body for POST /api/matches/{id}/simulate (admin only).
 */
public record SimulateRequest(String outcome) {}
