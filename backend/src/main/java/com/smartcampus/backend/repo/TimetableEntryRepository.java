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

public interface TimetableEntryRepository extends JpaRepository<TimetableEntry, Long> {
    @Query("select e from TimetableEntry e where e.timetable.academicYear.id = :ayId and e.timetable.id <> :ttId and e.day = :day and e.slot.id = :slotId and e.faculty.id = :facultyId")
    List<TimetableEntry> findFacultyClashes(@Param("ayId") Long ayId, @Param("ttId") Long ttId, @Param("day") DayOfWeek day, @Param("slotId") Long slotId, @Param("facultyId") Long facultyId);
    @Query("select e from TimetableEntry e where e.timetable.academicYear.id = :ayId and e.timetable.id <> :ttId and e.day = :day and e.slot.id = :slotId and lower(e.room) = lower(:room)")
    List<TimetableEntry> findRoomClashes(@Param("ayId") Long ayId, @Param("ttId") Long ttId, @Param("day") DayOfWeek day, @Param("slotId") Long slotId, @Param("room") String room);
    @Query("select e from TimetableEntry e where e.timetable.status = com.smartcampus.backend.model.Enums.TimetableStatus.APPROVED and e.timetable.academicYear.current = true and e.faculty.id = :facultyId")
    List<TimetableEntry> findApprovedForFaculty(@Param("facultyId") Long facultyId);
    @Query("select e from TimetableEntry e where e.timetable.status = com.smartcampus.backend.model.Enums.TimetableStatus.APPROVED and e.timetable.academicYear.current = true and e.timetable.classSection.id = :classId")
    List<TimetableEntry> findApprovedForClass(@Param("classId") Long classId);
    @Query("select e from TimetableEntry e where e.timetable.status = com.smartcampus.backend.model.Enums.TimetableStatus.APPROVED and e.timetable.academicYear.current = true and e.faculty.id = :facultyId and e.day = :day and e.slot.id = :slotId")
    List<TimetableEntry> findApprovedForFacultyAt(@Param("facultyId") Long facultyId, @Param("day") DayOfWeek day, @Param("slotId") Long slotId);
}
