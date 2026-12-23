package com.smartcampus.backend.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "timetables", uniqueConstraints = @UniqueConstraint(
        name = "uk_timetable", columnNames = {"class_id", "academic_year_id"}))
@Getter
@Setter
public class Timetable extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "class_id")
    private ClassSection classSection;
    @ManyToOne(optional = false)
    @JoinColumn(name = "academic_year_id")
    private AcademicYear academicYear;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Enums.TimetableStatus status = Enums.TimetableStatus.DRAFT;
    @Column(length = 500)
    private String remarks;
    private Instant submittedAt;
    @ManyToOne
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;
    private Instant reviewedAt;

    @OneToMany(mappedBy = "timetable", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TimetableEntry> entries = new ArrayList<>();
}
