package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

/** A class = department + year + section + semester. Timetable and attendance hang off this. */
@Entity
@Table(name = "classes", uniqueConstraints = @UniqueConstraint(
        name = "uk_class", columnNames = {"department_id", "year_of_study", "section", "semester"}))
@Getter
@Setter
public class ClassSection extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "year_of_study", nullable = false)
    private int year;

    @Column(nullable = false, length = 2)
    private String section;

    @Column(nullable = false)
    private int semester;

    /** e.g. CSE-3-A */
    public String getCode() {
        return department.getCode() + "-" + year + "-" + section;
    }
}
