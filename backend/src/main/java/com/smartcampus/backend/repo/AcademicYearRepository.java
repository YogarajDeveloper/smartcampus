package com.smartcampus.backend.repo;

import com.smartcampus.backend.model.*;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AcademicYearRepository extends JpaRepository<AcademicYear, Long> {
    Optional<AcademicYear> findFirstByCurrentTrue();
    boolean existsByLabel(String label);
    List<AcademicYear> findAllByOrderByStartDateDesc();
}
