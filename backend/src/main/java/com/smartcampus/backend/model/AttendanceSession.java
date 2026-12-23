package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/**
 * One period of one class on one date. Class/subject/slot are copied from the timetable
 * entry so history survives later timetable edits.
 */
@Entity
@Table(name = "attendance_sessions", uniqueConstraints = @UniqueConstraint(
        name = "uk_session", columnNames = {"class_id", "slot_id", "session_date"}))
@Getter
@Setter
public class AttendanceSession extends BaseEntity {
    @ManyToOne
    @JoinColumn(name = "timetable_entry_id")
    private TimetableEntry entry;
    @ManyToOne(optional = false)
    @JoinColumn(name = "class_id")
    private ClassSection classSection;
    @ManyToOne(optional = false)
    @JoinColumn(name = "subject_id")
    private Subject subject;
    @ManyToOne(optional = false)
    @JoinColumn(name = "slot_id")
    private Slot slot;
    @Column(name = "session_date", nullable = false)
    private LocalDate date;
    @ManyToOne(optional = false)
    @JoinColumn(name = "faculty_id")
    private User faculty;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Enums.SessionStatus status = Enums.SessionStatus.OPEN;
    /** When attendance was first submitted (from the app Clock); the lock window starts here. */
    @Column(nullable = false)
    private Instant markedAt;
    @ManyToOne
    @JoinColumn(name = "marked_by")
    private User markedBy;
    private Instant lockedAt;
}
