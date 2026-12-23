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

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {
    List<LeaveRequest> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    List<LeaveRequest> findByStudentClassSectionDepartmentIdOrderByCreatedAtDesc(Long departmentId);
    List<LeaveRequest> findByStudentClassSectionIdInOrderByCreatedAtDesc(java.util.Collection<Long> classIds);
    List<LeaveRequest> findAllByOrderByCreatedAtDesc();
    @Query("select l from LeaveRequest l where l.student.id = :studentId and l.status <> com.smartcampus.backend.model.Enums.LeaveStatus.REJECTED and l.fromDate <= :to and l.toDate >= :from")
    List<LeaveRequest> findOverlapping(@Param("studentId") Long studentId, @Param("from") LocalDate from, @Param("to") LocalDate to);
    @Query("select l from LeaveRequest l where l.student.classSection.id = :classId and l.status = com.smartcampus.backend.model.Enums.LeaveStatus.APPROVED and l.fromDate <= :date and l.toDate >= :date")
    List<LeaveRequest> findApprovedForClassOn(@Param("classId") Long classId, @Param("date") LocalDate date);
    long countByStatusAndStudentClassSectionDepartmentId(Enums.LeaveStatus status, Long departmentId);
}
