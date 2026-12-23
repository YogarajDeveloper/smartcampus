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

public interface SubstitutionRepository extends JpaRepository<Substitution, Long> {
    Optional<Substitution> findByEntryIdAndDate(Long entryId, LocalDate date);
    List<Substitution> findBySubstituteIdAndDate(Long substituteId, LocalDate date);
    List<Substitution> findByDate(LocalDate date);
    List<Substitution> findByEntryTimetableClassSectionDepartmentIdAndDate(Long departmentId, LocalDate date);
    List<Substitution> findByEntryTimetableId(Long timetableId);
    List<Substitution> findBySubstituteIdAndDateAndEntrySlotId(Long substituteId, LocalDate date, Long slotId);
}
