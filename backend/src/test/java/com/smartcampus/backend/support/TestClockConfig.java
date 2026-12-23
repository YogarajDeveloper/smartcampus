package com.smartcampus.backend.support;

import java.time.LocalDateTime;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

@TestConfiguration
public class TestClockConfig {
    /** Wednesday 16 Dec 2026, 10:00 IST. */
    public static final LocalDateTime START = LocalDateTime.of(2026, 12, 16, 10, 0);

    @Bean
    @Primary
    public MutableClock testClock() {
        return new MutableClock(START);
    }
}
