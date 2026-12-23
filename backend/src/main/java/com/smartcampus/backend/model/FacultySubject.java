package com.smartcampus.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

/** Who teaches what to whom. */
@Entity
@Table(name = "faculty_subjects", uniqueConstraints = @UniqueConstraint(
        name = "uk_faculty_subject", columnNames = {"faculty_id", "subject_id", "class_id"}))
@Getter
@Setter
public class FacultySubject extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "faculty_id")
    private User faculty;
    @ManyToOne(optional = false)
    @JoinColumn(name = "subject_id")
    private Subject subject;
    @ManyToOne(optional = false)
    @JoinColumn(name = "class_id")
    private ClassSection classSection;
}
