package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.DayOfWeek;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "timetable_entries", uniqueConstraints = @UniqueConstraint(
        name = "uk_tt_entry", columnNames = {"timetable_id", "day_of_week", "slot_id"}))
@Getter
@Setter
public class TimetableEntry extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "timetable_id")
    private Timetable timetable;
    @Enumerated(EnumType.STRING)
    @Column(name = "day_of_week", nullable = false, length = 10)
    private DayOfWeek day;
    @ManyToOne(optional = false)
    @JoinColumn(name = "slot_id")
    private Slot slot;
    @ManyToOne(optional = false)
    @JoinColumn(name = "subject_id")
    private Subject subject;
    @ManyToOne(optional = false)
    @JoinColumn(name = "faculty_id")
    private User faculty;
    @Column(nullable = false, length = 30)
    private String room;
}
