package com.smartcampus.backend.service;

import com.smartcampus.backend.model.AuditLog;
import com.smartcampus.backend.repo.AuditLogRepository;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import org.springframework.stereotype.Service;

/** Append-only audit trail of security-relevant and data-changing actions. */
@Service
public class AuditService {
    private final AuditLogRepository repo;

    public AuditService(AuditLogRepository repo) {
        this.repo = repo;
    }

    public void log(String action, String entityType, Long entityId, Long departmentId, String details) {
        AuditLog a = new AuditLog();
        AuthUser u = AuthContext.currentOrNull();
        if (u != null) {
            a.setActorId(u.id());
            a.setActorEmail(u.email());
        }
        a.setAction(action);
        a.setEntityType(entityType);
        a.setEntityId(entityId);
        a.setDepartmentId(departmentId);
        a.setDetails(details == null ? null : details.length() > 2000 ? details.substring(0, 2000) : details);
        repo.save(a);
    }
}
