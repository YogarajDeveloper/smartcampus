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

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {
    List<AttendanceRecord> findBySessionId(Long sessionId);
    List<AttendanceRecord> findByStudentId(Long studentId);
    List<AttendanceRecord> findBySessionClassSectionId(Long classId);
    List<AttendanceRecord> findBySessionClassSectionDepartmentId(Long departmentId);
    List<AttendanceRecord> findBySessionDate(LocalDate date);
    List<AttendanceRecord> findByStudentIdAndSessionDateBetween(Long studentId, LocalDate from, LocalDate to);
    @Query("select r from AttendanceRecord r where r.student.id = :studentId and r.session.date between :from and :to and r.status = com.smartcampus.backend.model.Enums.AttendanceStatus.ABSENT")
    List<AttendanceRecord> findAbsencesInRange(@Param("studentId") Long studentId, @Param("from") LocalDate from, @Param("to") LocalDate to);
}
