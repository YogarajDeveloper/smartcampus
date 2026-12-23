package com.smartcampus.backend.support;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Test clock that can be moved, to exercise lock windows and weekday rules deterministically. */
public class MutableClock extends Clock {
    public static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
    private volatile Instant now;

    public MutableClock(LocalDateTime start) {
        this.now = start.atZone(ZONE).toInstant();
    }

    public void set(LocalDateTime t) { now = t.atZone(ZONE).toInstant(); }
    public void advance(Duration d) { now = now.plus(d); }

    @Override public ZoneId getZone() { return ZONE; }
    @Override public Clock withZone(ZoneId zone) { return this; }
    @Override public Instant instant() { return now; }
}
