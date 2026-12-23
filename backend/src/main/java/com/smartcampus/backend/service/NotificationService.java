package com.smartcampus.backend.service;

import com.smartcampus.backend.dto.Views.NotificationView;
import com.smartcampus.backend.model.Notification;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.NotificationRepository;
import com.smartcampus.backend.repo.UserRepository;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Persists in-app notifications and pushes them live over SSE after the transaction commits. */
@Service
public class NotificationService {
    private final NotificationRepository repo;
    private final UserRepository users;
    private final RealtimeService realtime;

    public NotificationService(NotificationRepository repo, UserRepository users, RealtimeService realtime) {
        this.repo = repo;
        this.users = users;
        this.realtime = realtime;
    }

    public void notify(User user, String type, String title, String message) {
        if (user == null) return;
        Notification n = new Notification();
        n.setUser(user);
        n.setType(type);
        n.setTitle(truncate(title, 150));
        n.setMessage(truncate(message, 500));
        repo.save(n);
        NotificationView view = NotificationView.of(n);
        afterCommit(() -> realtime.publish("user:" + user.getId(), "notification", view));
    }

    public void notifyAll(Collection<User> targets, String type, String title, String message) {
        targets.stream().distinct().forEach(u -> notify(u, type, title, message));
    }

    public void notifyPermissionHolders(String permission, String type, String title, String message) {
        notifyAll(users.findActiveWithPermission(permission), type, title, message);
    }

    public boolean sentSince(Long userId, String type, Instant since) {
        return repo.existsByUserIdAndTypeAndCreatedAtAfter(userId, type, since);
    }

    /** Broadcast a non-persistent event (dashboard refresh etc.) to a room after commit. */
    public void broadcast(String room, String event, Map<String, Object> data) {
        afterCommit(() -> realtime.publish(room, event, data));
    }

    @Transactional(readOnly = true)
    public List<NotificationView> list(Long userId) {
        return repo.findTop50ByUserIdOrderByCreatedAtDesc(userId).stream().map(NotificationView::of).toList();
    }

    public long unread(Long userId) {
        return repo.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public void markRead(Long userId, Long id) {
        repo.findById(id).filter(n -> n.getUser().getId().equals(userId)).ifPresent(n -> n.setRead(true));
    }

    @Transactional
    public int markAllRead(Long userId) {
        return repo.markAllRead(userId);
    }

    private static void afterCommit(Runnable r) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    r.run();
                }
            });
        } else {
            r.run();
        }
    }

    private static String truncate(String s, int max) {
        return s == null ? "" : s.length() > max ? s.substring(0, max) : s;
    }
}
