package com.smartcampus.backend.dto;

import com.smartcampus.backend.model.*;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** Outbound representations. Entities are never serialised directly. */
public final class Views {
    private Views() {}

    private static Long idOf(BaseEntity e) { return e == null ? null : e.getId(); }
    private static String nameOf(User u) { return u == null ? null : u.getName(); }

    public record Ref(Long id, String label) {}

    public record LoginResponse(String accessToken, String refreshToken, long expiresIn, Me user) {}

    public record Me(Long id, String name, String email, String role, String roleDisplayName, String scope,
                     Long departmentId, String departmentName, List<String> permissions,
                     Long studentId, Long classId, List<Ref> children) {}

    public record UserView(Long id, String name, String email, String phone, String role, String roleDisplayName,
                           Long departmentId, String departmentCode, String status, Instant createdAt,
                           String employeeId, String designation, LocalDate joiningDate,
                           Long studentId, String rollNo, String regNo, Long classId, String classCode, Integer admissionYear,
                           String activationLink) {
        public static UserView of(User u, Staff staff, Student student, String activationLink) {
            return new UserView(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole().getName(),
                    u.getRole().getDisplayName(), idOf(u.getDepartment()),
                    u.getDepartment() == null ? null : u.getDepartment().getCode(), u.getStatus().name(), u.getCreatedAt(),
                    staff == null ? null : staff.getEmployeeId(), staff == null ? null : staff.getDesignation(),
                    staff == null ? null : staff.getJoiningDate(),
                    student == null ? null : student.getId(), student == null ? null : student.getRollNo(),
                    student == null ? null : student.getRegNo(),
                    student == null ? null : student.getClassSection().getId(),
                    student == null ? null : student.getClassSection().getCode(),
                    student == null ? null : student.getAdmissionYear(), activationLink);
        }
    }

    public record StudentView(Long id, Long userId, String name, String email, String rollNo, String regNo,
                              Long classId, String classCode, int admissionYear, String status, String parentName) {
        public static StudentView of(Student s) {
            return new StudentView(s.getId(), s.getUser().getId(), s.getUser().getName(), s.getUser().getEmail(),
                    s.getRollNo(), s.getRegNo(), s.getClassSection().getId(), s.getClassSection().getCode(),
                    s.getAdmissionYear(), s.getUser().getStatus().name(), nameOf(s.getParent()));
        }
    }

    public record ImportResult(int created, List<UserView> users) {}

    public record RowError(int row, List<String> errors) {}

    public record PermissionView(String code, String description) {}

    public record RoleView(Long id, String name, String displayName, String scope, List<String> permissions,
                           long userCount, boolean editable) {}

    public record CollegeView(Long id, String name, String code, String address, String phone, String email) {
        public static CollegeView of(College c) {
            return c == null ? null : new CollegeView(c.getId(), c.getName(), c.getCode(), c.getAddress(), c.getPhone(), c.getEmail());
        }
    }

    public record AcademicYearView(Long id, String label, LocalDate startDate, LocalDate endDate, boolean current) {
        public static AcademicYearView of(AcademicYear a) {
            return new AcademicYearView(a.getId(), a.getLabel(), a.getStartDate(), a.getEndDate(), a.isCurrent());
        }
    }

    public record DepartmentView(Long id, String name, String code, Long hodId, String hodName,
                                 long studentCount, long facultyCount) {}

    public record ClassView(Long id, Long departmentId, String departmentCode, int year, String section, int semester, String code) {
        public static ClassView of(ClassSection c) {
            return new ClassView(c.getId(), c.getDepartment().getId(), c.getDepartment().getCode(), c.getYear(),
                    c.getSection(), c.getSemester(), c.getCode());
        }
    }

    public record SubjectView(Long id, Long departmentId, String departmentCode, int semester, String name, String code,
                              int credits, String type) {
        public static SubjectView of(Subject s) {
            return new SubjectView(s.getId(), s.getDepartment().getId(), s.getDepartment().getCode(), s.getSemester(),
                    s.getName(), s.getCode(), s.getCredits(), s.getType().name());
        }
    }

    public record SlotView(Long id, int slotNo, LocalTime startTime, LocalTime endTime) {
        public static SlotView of(Slot s) {
            return new SlotView(s.getId(), s.getSlotNo(), s.getStartTime(), s.getEndTime());
        }
    }

    public record FacultySubjectView(Long id, Long facultyId, String facultyName, Long subjectId, String subjectCode,
                                     String subjectName, String subjectType, Long classId, String classCode) {
        public static FacultySubjectView of(FacultySubject f) {
            return new FacultySubjectView(f.getId(), f.getFaculty().getId(), f.getFaculty().getName(),
                    f.getSubject().getId(), f.getSubject().getCode(), f.getSubject().getName(), f.getSubject().getType().name(),
                    f.getClassSection().getId(), f.getClassSection().getCode());
        }
    }

    public record EntryView(Long id, DayOfWeek day, Long slotId, int slotNo, LocalTime startTime, LocalTime endTime,
                            Long subjectId, String subjectCode, String subjectName, String subjectType,
                            Long facultyId, String facultyName, String room) {
        public static EntryView of(TimetableEntry e) {
            return new EntryView(e.getId(), e.getDay(), e.getSlot().getId(), e.getSlot().getSlotNo(), e.getSlot().getStartTime(),
                    e.getSlot().getEndTime(), e.getSubject().getId(), e.getSubject().getCode(), e.getSubject().getName(),
                    e.getSubject().getType().name(), e.getFaculty().getId(), e.getFaculty().getName(), e.getRoom());
        }
    }

    public record TimetableView(Long id, Long classId, String classCode, Long departmentId, int semester,
                                Long academicYearId, String academicYear, String status, String remarks,
                                Instant submittedAt, String reviewedBy, Instant reviewedAt, List<EntryView> entries) {
        public static TimetableView of(Timetable t, boolean withEntries) {
            List<EntryView> entries = withEntries
                    ? t.getEntries().stream()
                        .sorted(Comparator.comparing(TimetableEntry::getDay).thenComparing(e -> e.getSlot().getSlotNo()))
                        .map(EntryView::of).toList()
                    : List.of();
            return new TimetableView(t.getId(), t.getClassSection().getId(), t.getClassSection().getCode(),
                    t.getClassSection().getDepartment().getId(), t.getClassSection().getSemester(),
                    t.getAcademicYear().getId(), t.getAcademicYear().getLabel(), t.getStatus().name(), t.getRemarks(),
                    t.getSubmittedAt(), nameOf(t.getReviewedBy()), t.getReviewedAt(), entries);
        }
    }

    /** A clash or a validation problem on one cell of the timetable grid. */
    public record GridProblem(int index, DayOfWeek day, Integer slotNo, String type, String message) {}

    public record SubstitutionView(Long id, Long entryId, LocalDate date, DayOfWeek day, int slotNo, String classCode,
                                   String subjectCode, Long originalFacultyId, String originalFaculty,
                                   Long substituteId, String substitute, String reason) {
        public static SubstitutionView of(Substitution s) {
            TimetableEntry e = s.getEntry();
            return new SubstitutionView(s.getId(), e.getId(), s.getDate(), e.getDay(), e.getSlot().getSlotNo(),
                    e.getTimetable().getClassSection().getCode(), e.getSubject().getCode(), e.getFaculty().getId(),
                    e.getFaculty().getName(), s.getSubstitute().getId(), s.getSubstitute().getName(), s.getReason());
        }
    }

    /** One period in someone's day: "My timetable today". */
    public record Period(Long entryId, LocalDate date, int slotNo, LocalTime startTime, LocalTime endTime,
                         Long classId, String classCode, Long subjectId, String subjectCode, String subjectName,
                         Long facultyId, String facultyName, String room, boolean substitution,
                         Long sessionId, String sessionStatus) {}

    public record RosterStudent(Long studentId, String rollNo, String name, String status, String leaveType) {}

    public record Roster(Long sessionId, String sessionStatus, boolean locked, boolean canEdit, Instant markedAt,
                         Period period, List<RosterStudent> students) {}

    public record SessionView(Long id, LocalDate date, Long classId, String classCode, Long subjectId, String subjectCode,
                              int slotNo, Long facultyId, String facultyName, String status, boolean locked,
                              Instant markedAt, long present, long absent, long late, long od, long total) {}

    public record SubjectAttendance(Long subjectId, String subjectCode, String subjectName,
                                    long conducted, long attended, double percentage, boolean shortage) {}

    public record AttendanceSummary(Long studentId, String studentName, String rollNo, String classCode,
                                    long conducted, long attended, double percentage, boolean shortage,
                                    double threshold, List<SubjectAttendance> subjects, List<AbsenceView> recentAbsences) {}

    public record AbsenceView(LocalDate date, int slotNo, String subjectCode, String status) {}

    public record LeaveView(Long id, Long studentId, String studentName, String rollNo, String classCode, String type,
                            LocalDate fromDate, LocalDate toDate, String reason, String status,
                            String reviewedBy, Instant reviewedAt, String remarks, Instant createdAt) {
        public static LeaveView of(LeaveRequest l) {
            return new LeaveView(l.getId(), l.getStudent().getId(), l.getStudent().getUser().getName(),
                    l.getStudent().getRollNo(), l.getStudent().getClassSection().getCode(), l.getType().name(),
                    l.getFromDate(), l.getToDate(), l.getReason(), l.getStatus().name(), nameOf(l.getReviewedBy()),
                    l.getReviewedAt(), l.getRemarks(), l.getCreatedAt());
        }
    }

    public record NotificationView(Long id, String type, String title, String message, boolean read, Instant createdAt) {
        public static NotificationView of(Notification n) {
            return new NotificationView(n.getId(), n.getType(), n.getTitle(), n.getMessage(), n.isRead(), n.getCreatedAt());
        }
    }

    public record AuditView(Long id, Long actorId, String actorEmail, String action, String entityType, Long entityId,
                            Long departmentId, String details, Instant createdAt) {
        public static AuditView of(AuditLog a) {
            return new AuditView(a.getId(), a.getActorId(), a.getActorEmail(), a.getAction(), a.getEntityType(),
                    a.getEntityId(), a.getDepartmentId(), a.getDetails(), a.getCreatedAt());
        }
    }

    /** Generic tabular report, rendered as JSON, Excel or PDF. */
    public record ReportTable(String title, String subtitle, List<String> headers, List<List<Object>> rows) {}

    public record DeptToday(Long departmentId, String code, String name, long present, long total, double percentage) {}

    public record ClassToday(Long classId, String code, long present, long total, double percentage) {}

    public record Dashboard(String role, LocalDate today, Map<String, Object> college, Map<String, Object> department,
                            List<Period> myPeriods, AttendanceSummary myAttendance, List<AttendanceSummary> children) {}
}
