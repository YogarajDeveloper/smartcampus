package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "students", uniqueConstraints = @UniqueConstraint(
        name = "uk_student_roll", columnNames = {"class_id", "roll_no"}))
@Getter
@Setter
public class Student extends BaseEntity {
    @OneToOne(optional = false)
    @JoinColumn(name = "user_id", unique = true)
    private User user;
    @Column(name = "roll_no", nullable = false, length = 20)
    private String rollNo;
    @Column(nullable = false, unique = true, length = 30)
    private String regNo;
    @ManyToOne(optional = false)
    @JoinColumn(name = "class_id")
    private ClassSection classSection;
    @Column(nullable = false)
    private int admissionYear;
    /** Optional parent account (read-only access to this student). */
    @ManyToOne
    @JoinColumn(name = "parent_id")
    private User parent;
}
