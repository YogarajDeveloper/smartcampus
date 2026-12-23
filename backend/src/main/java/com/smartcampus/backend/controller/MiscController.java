package com.smartcampus.backend.controller;

import com.smartcampus.backend.dto.Views.AuditView;
import com.smartcampus.backend.dto.Views.Dashboard;
import com.smartcampus.backend.dto.Views.NotificationView;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.repo.AuditLogRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import com.smartcampus.backend.service.DashboardService;
import com.smartcampus.backend.service.NotificationService;
import com.smartcampus.backend.service.RealtimeService;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Dashboard, notifications, the live SSE stream and audit logs. */
@RestController
@RequestMapping("/api")
public class MiscController {
    private final DashboardService dashboard;
    private final NotificationService notifications;
    private final RealtimeService realtime;
    private final StudentRepository students;
    private final AuditLogRepository auditLogs;
    private final AccessService access;

    public MiscController(DashboardService dashboard, NotificationService notifications, RealtimeService realtime,
                          StudentRepository students, AuditLogRepository auditLogs, AccessService access) {
        this.dashboard = dashboard;
        this.notifications = notifications;
        this.realtime = realtime;
        this.students = students;
        this.auditLogs = auditLogs;
        this.access = access;
    }

    @GetMapping("/dashboard")
    public Dashboard dashboard() {
        return dashboard.summary();
    }

    @GetMapping("/notifications")
    public Map<String, Object> notifications() {
        Long id = AuthContext.current().id();
        return Map.of("unread", notifications.unread(id), "items", notifications.list(id));
    }

    @PostMapping("/notifications/{id}/read")
    public ResponseEntity<Void> read(@PathVariable Long id) {
        notifications.markRead(AuthContext.current().id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/notifications/read-all")
    public Map<String, Integer> readAll() {
        return Map.of("updated", notifications.markAllRead(AuthContext.current().id()));
    }

    /** Live stream. Rooms: user:ID, role:NAME, dept:ID, class:ID (students/parents), college (global roles). */
    @GetMapping(value = "/realtime/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Transactional(readOnly = true)
    public SseEmitter stream() {
        AuthUser u = AuthContext.current();
        Set<String> rooms = new LinkedHashSet<>();
        rooms.add("user:" + u.id());
        rooms.add("role:" + u.role());
        if (u.departmentId() != null) rooms.add("dept:" + u.departmentId());
        if (u.isGlobal()) rooms.add("college");
        students.findByUserId(u.id()).ifPresent(s -> rooms.add("class:" + s.getClassSection().getId()));
        for (Student child : students.findByParentId(u.id())) rooms.add("class:" + child.getClassSection().getId());
        return realtime.subscribe(rooms);
    }

    @GetMapping("/audit-logs")
    @Transactional(readOnly = true)
    public List<AuditView> audit(@RequestParam(required = false) String entityType, @RequestParam(required = false) Long entityId) {
        AuthUser u = access.require(Perm.AUDIT_VIEW);
        if (entityType != null && entityId != null) {
            return auditLogs.findByEntityTypeAndEntityIdOrderByCreatedAtDesc(entityType, entityId).stream()
                    .filter(a -> u.isGlobal() || (a.getDepartmentId() != null && a.getDepartmentId().equals(u.departmentId())))
                    .map(AuditView::of).toList();
        }
        var list = u.isGlobal() ? auditLogs.findTop200ByOrderByCreatedAtDesc()
                : u.departmentId() == null ? List.<com.smartcampus.backend.model.AuditLog>of()
                : auditLogs.findTop200ByDepartmentIdOrderByCreatedAtDesc(u.departmentId());
        return list.stream().map(AuditView::of).toList();
    }
}
