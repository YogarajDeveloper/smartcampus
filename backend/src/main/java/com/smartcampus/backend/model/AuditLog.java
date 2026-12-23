package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "audit_logs")
@Getter
@Setter
public class AuditLog extends BaseEntity {
    private Long actorId;
    @Column(length = 120)
    private String actorEmail;
    @Column(nullable = false, length = 60)
    private String action;
    @Column(nullable = false, length = 60)
    private String entityType;
    private Long entityId;
    /** Department the change belongs to, so HODs only see their own audit trail. */
    private Long departmentId;
    @Column(length = 2000)
    private String details;
}
