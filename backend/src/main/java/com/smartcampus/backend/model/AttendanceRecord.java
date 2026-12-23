package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "attendance_records", uniqueConstraints = @UniqueConstraint(
        name = "uk_record", columnNames = {"session_id", "student_id"}))
@Getter
@Setter
public class AttendanceRecord extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "session_id")
    private AttendanceSession session;
    @ManyToOne(optional = false)
    @JoinColumn(name = "student_id")
    private Student student;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Enums.AttendanceStatus status;
}
