package com.smartcampus.backend.service;

import java.io.IOException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Server-Sent Events with rooms (user:12, class:5, dept:2, role:PRINCIPAL, college).
 * Single-node in-memory broker; to scale horizontally, fan out publish() through Redis pub/sub.
 */
@Service
public class RealtimeService {
    private static final Logger log = LoggerFactory.getLogger(RealtimeService.class);
    private static final long TIMEOUT_MS = 30 * 60 * 1000L;

    private final Map<String, Set<SseEmitter>> rooms = new ConcurrentHashMap<>();

    public SseEmitter subscribe(Collection<String> roomNames) {
        SseEmitter emitter = new SseEmitter(TIMEOUT_MS);
        List<String> joined = List.copyOf(roomNames);
        joined.forEach(r -> rooms.computeIfAbsent(r, k -> ConcurrentHashMap.newKeySet()).add(emitter));
        Runnable cleanup = () -> joined.forEach(r -> {
            Set<SseEmitter> set = rooms.get(r);
            if (set != null) set.remove(emitter);
        });
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());
        try {
            emitter.send(SseEmitter.event().name("connected").data(Map.of("rooms", joined), MediaType.APPLICATION_JSON));
        } catch (IOException e) {
            cleanup.run();
        }
        return emitter;
    }

    public void publish(String room, String event, Object data) {
        Set<SseEmitter> set = rooms.get(room);
        if (set == null || set.isEmpty()) return;
        for (SseEmitter emitter : set) {
            try {
                emitter.send(SseEmitter.event().name(event).data(data, MediaType.APPLICATION_JSON));
            } catch (Exception e) {
                set.remove(emitter);
                log.debug("Dropped SSE subscriber in {}: {}", room, e.getMessage());
            }
        }
    }

    public int subscriberCount(String room) {
        Set<SseEmitter> set = rooms.get(room);
        return set == null ? 0 : set.size();
    }

    /** Keeps proxies from closing idle connections. */
    @Scheduled(fixedRate = 25_000)
    public void heartbeat() {
        rooms.values().forEach(set -> set.forEach(e -> {
            try {
                e.send(SseEmitter.event().comment("ping"));
            } catch (Exception ex) {
                set.remove(e);
            }
        }));
    }
}
