package com.krikbuzz.common.model;

import java.util.List;

public record TeamInfo(
        String code,
        String name,
        String flag,
        String color,
        List<String> playingXI
) {}
