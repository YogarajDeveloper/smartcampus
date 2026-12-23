package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "academic_years")
@Getter
@Setter
public class AcademicYear extends BaseEntity {
    @Column(nullable = false, unique = true, length = 9)
    private String label;
    @Column(nullable = false)
    private LocalDate startDate;
    @Column(nullable = false)
    private LocalDate endDate;
    @Column(name = "is_current", nullable = false)
    private boolean current;

    public boolean contains(LocalDate d) {
        return !d.isBefore(startDate) && !d.isAfter(endDate);
    }
}
