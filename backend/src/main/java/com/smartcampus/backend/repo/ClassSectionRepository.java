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

public interface ClassSectionRepository extends JpaRepository<ClassSection, Long> {
    List<ClassSection> findByDepartmentIdOrderByYearAscSectionAsc(Long departmentId);
    List<ClassSection> findAllByOrderByDepartmentIdAscYearAscSectionAsc();
    boolean existsByDepartmentIdAndYearAndSectionAndSemester(Long departmentId, int year, String section, int semester);
    Optional<ClassSection> findByDepartmentCodeIgnoreCaseAndYearAndSectionIgnoreCase(String deptCode, int year, String section);
}
