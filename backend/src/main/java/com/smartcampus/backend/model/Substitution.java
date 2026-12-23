package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/** One-day replacement of the faculty for a timetable entry. */
@Entity
@Table(name = "substitutions", uniqueConstraints = @UniqueConstraint(
        name = "uk_substitution", columnNames = {"entry_id", "sub_date"}))
@Getter
@Setter
public class Substitution extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "entry_id")
    private TimetableEntry entry;
    @Column(name = "sub_date", nullable = false)
    private LocalDate date;
    @ManyToOne(optional = false)
    @JoinColumn(name = "substitute_id")
    private User substitute;
    @Column(length = 300)
    private String reason;
    @ManyToOne
    @JoinColumn(name = "assigned_by")
    private User assignedBy;
}
