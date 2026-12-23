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

public interface StudentRepository extends JpaRepository<Student, Long> {
    Optional<Student> findByUserId(Long userId);
    List<Student> findByParentId(Long parentId);
    List<Student> findByClassSectionIdOrderByRollNoAsc(Long classId);
    List<Student> findByClassSectionDepartmentId(Long departmentId);
    boolean existsByRegNoIgnoreCase(String regNo);
    boolean existsByClassSectionIdAndRollNoIgnoreCase(Long classId, String rollNo);
    long countByClassSectionDepartmentId(Long departmentId);
}
