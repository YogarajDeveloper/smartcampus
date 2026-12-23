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

public interface FacultySubjectRepository extends JpaRepository<FacultySubject, Long> {
    List<FacultySubject> findByClassSectionId(Long classId);
    List<FacultySubject> findByFacultyId(Long facultyId);
    List<FacultySubject> findByClassSectionDepartmentId(Long departmentId);
    boolean existsByFacultyIdAndSubjectIdAndClassSectionId(Long facultyId, Long subjectId, Long classId);
    boolean existsByFacultyIdAndClassSectionId(Long facultyId, Long classId);
}
