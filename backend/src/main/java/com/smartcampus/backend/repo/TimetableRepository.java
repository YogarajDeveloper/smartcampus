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

public interface TimetableRepository extends JpaRepository<Timetable, Long> {
    Optional<Timetable> findByClassSectionIdAndAcademicYearId(Long classId, Long academicYearId);
    List<Timetable> findByClassSectionDepartmentId(Long departmentId);
    List<Timetable> findByStatus(Enums.TimetableStatus status);
    long countByStatus(Enums.TimetableStatus status);
}
