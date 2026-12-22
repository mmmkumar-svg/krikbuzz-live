package com.krikbuzz.common.ai;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class NumericFactVerifierTest {

    @Test
    void acceptsGroundedAnswerAndRejectsHallucinatedStats() {
        Set<String> allowed = Set.of("72", "42", "156", "3", "16.2", "171.43");
        var ok = NumericFactVerifier.verify(
                "Virat Kohli is the top scorer with 72 runs off 42 balls (SR 171.43) at 156/3 (16.2).",
                allowed, true
        );
        assertTrue(ok.verified());

        var bad = NumericFactVerifier.verify(
                "Virat Kohli is the top scorer with 78 runs off 42 balls (SR 185.7).",
                allowed, true
        );
        assertFalse(bad.verified());
        assertTrue(bad.ungroundedNumbers().contains("78"));
        assertTrue(bad.ungroundedNumbers().contains("185.7"));
    }
}
