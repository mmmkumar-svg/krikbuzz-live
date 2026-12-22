package com.krikbuzz.ai;

import com.krikbuzz.ai.service.LlmAdapterService;
import com.krikbuzz.ai.service.ModerationService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ModerationServiceTest {

    private final ModerationService service = new ModerationService(
            new LlmAdapterService("deterministic", "", "gemini-2.0-flash", "", "llama", "", "meta")
    );

    @Test
    void allowsFriendlyCricketBanter() {
        assertTrue(service.moderate("What a cover drive by Kohli! Let's go India!").allowed());
        assertTrue(service.moderate("Bowler needs to pitch it up in the death overs.").allowed());
    }

    @Test
    void blocksAbuseObfuscationAndHinglishSlurs() {
        assertFalse(service.moderate("You are a stupid idiot!").allowed());
        assertFalse(service.moderate("f*ck this bowler").allowed());
        assertFalse(service.moderate("i d i o t fan").allowed());
        assertFalse(service.moderate("kya chutiya bowling hai").allowed());
        assertFalse(service.moderate("Check free tickets at https://scam.example.com").allowed());
    }
}
