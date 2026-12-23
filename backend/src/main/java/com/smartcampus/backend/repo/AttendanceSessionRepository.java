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

public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, Long> {
    Optional<AttendanceSession> findByClassSectionIdAndSlotIdAndDate(Long classId, Long slotId, LocalDate date);
    List<AttendanceSession> findByClassSectionIdAndDate(Long classId, LocalDate date);
    List<AttendanceSession> findByEntryIdIn(java.util.Collection<Long> entryIds);
    List<AttendanceSession> findByStatusAndMarkedAtBefore(Enums.SessionStatus status, java.time.Instant before);
    long countByDate(LocalDate date);
}
