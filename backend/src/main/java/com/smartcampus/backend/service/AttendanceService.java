package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.AbsenceView;
import com.smartcampus.backend.dto.Views.AttendanceSummary;
import com.smartcampus.backend.dto.Views.Period;
import com.smartcampus.backend.dto.Views.Roster;
import com.smartcampus.backend.dto.Views.RosterStudent;
import com.smartcampus.backend.dto.Views.SessionView;
import com.smartcampus.backend.dto.Views.SubjectAttendance;
import com.smartcampus.backend.model.AttendanceRecord;
import com.smartcampus.backend.model.AttendanceSession;
import com.smartcampus.backend.model.ClassSection;
import com.smartcampus.backend.model.Enums.AttendanceStatus;
import com.smartcampus.backend.model.Enums.LeaveType;
import com.smartcampus.backend.model.Enums.SessionStatus;
import com.smartcampus.backend.model.Enums.TimetableStatus;
import com.smartcampus.backend.model.LeaveRequest;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.model.Subject;
import com.smartcampus.backend.model.Substitution;
import com.smartcampus.backend.model.TimetableEntry;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.AttendanceRecordRepository;
import com.smartcampus.backend.repo.AttendanceSessionRepository;
import com.smartcampus.backend.repo.FacultySubjectRepository;
import com.smartcampus.backend.repo.LeaveRequestRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.SubstitutionRepository;
import com.smartcampus.backend.repo.TimetableEntryRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Attendance marking. Rules:
 * <ul>
 *   <li>Only for an APPROVED timetable, on the entry's weekday, not in the future, inside the academic year.</li>
 *   <li>The assigned faculty (or that day's substitute) marks; everyone defaults to PRESENT (OD/ABSENT if on approved OD/leave).</li>
 *   <li>A session locks {@code app.attendance.lock-hours} after it was first marked. After that only a holder of
 *       attendance.edit_locked for the department (HOD) may edit, and every change is audit-logged.</li>
 * </ul>
 */
@Service
public class AttendanceService {
    private static final Logger log = LoggerFactory.getLogger(AttendanceService.class);

    private final AttendanceSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final TimetableEntryRepository entries;
    private final SubstitutionRepository substitutions;
    private final StudentRepository students;
    private final LeaveRequestRepository leaves;
    private final FacultySubjectRepository mappings;
    private final UserRepository users;
    private final TimetableService timetables;
    private final AccessService access;
    private final AuditService audit;
    private final NotificationService notifications;
    private final Clock clock;
    private final Duration lockAfter;
    private final double threshold;

    public AttendanceService(AttendanceSessionRepository sessions, AttendanceRecordRepository records,
                             TimetableEntryRepository entries, SubstitutionRepository substitutions,
                             StudentRepository students, LeaveRequestRepository leaves, FacultySubjectRepository mappings,
                             UserRepository users, TimetableService timetables, AccessService access, AuditService audit,
                             NotificationService notifications, Clock clock,
                             @Value("${app.attendance.lock-hours:24}") long lockHours,
                             @Value("${app.attendance.shortage-threshold:75}") double threshold) {
        this.sessions = sessions;
        this.records = records;
        this.entries = entries;
        this.substitutions = substitutions;
        this.students = students;
        this.leaves = leaves;
        this.mappings = mappings;
        this.users = users;
        this.timetables = timetables;
        this.access = access;
        this.audit = audit;
        this.notifications = notifications;
        this.clock = clock;
        this.lockAfter = Duration.ofHours(lockHours);
        this.threshold = threshold;
    }

    public double threshold() {
        return threshold;
    }

    // ------------------------------------------------------------ marking

    /** Context of one period on one date, with who may do what. */
    private record Ctx(TimetableEntry entry, LocalDate date, ClassSection cls, User assigned, boolean substitution,
                       boolean isAssigned, boolean isDeptEditor, AttendanceSession session) {}

    private Ctx context(Long entryId, LocalDate date) {
        AuthUser u = access.require(Perm.ATTENDANCE_MARK);
        TimetableEntry e = entries.findById(entryId).orElseThrow(() -> ApiException.notFound("Timetable entry"));
        if (e.getTimetable().getStatus() != TimetableStatus.APPROVED) {
            throw ApiException.conflict("Attendance can only be marked on an approved timetable");
        }
        LocalDate today = LocalDate.now(clock);
        if (date.isAfter(today)) throw ApiException.field(HttpStatus.BAD_REQUEST, "date", "Cannot mark attendance for a future date");
        if (date.getDayOfWeek() != e.getDay()) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "date", "This period is on " + e.getDay() + " but " + date + " is a " + date.getDayOfWeek());
        }
        if (!e.getTimetable().getAcademicYear().contains(date)) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "date", "Date is outside the academic year " + e.getTimetable().getAcademicYear().getLabel());
        }
        ClassSection c = e.getTimetable().getClassSection();
        Substitution sub = substitutions.findByEntryIdAndDate(e.getId(), date).orElse(null);
        User assigned = sub != null ? sub.getSubstitute() : e.getFaculty();
        boolean isAssigned = assigned.getId().equals(u.id());
        boolean isDeptEditor = access.can(u, Perm.ATTENDANCE_EDIT_LOCKED, c.getDepartment().getId());
        if (!isAssigned && !isDeptEditor) {
            throw ApiException.forbidden(sub != null ? "This period was assigned to substitute " + assigned.getName()
                    : "You are not assigned to this period");
        }
        AttendanceSession s = sessions.findByClassSectionIdAndSlotIdAndDate(c.getId(), e.getSlot().getId(), date).orElse(null);
        return new Ctx(e, date, c, assigned, sub != null, isAssigned, isDeptEditor, s);
    }

    public boolean isLocked(AttendanceSession s) {
        return s.getStatus() == SessionStatus.LOCKED || clock.instant().isAfter(s.getMarkedAt().plus(lockAfter));
    }

    /** Student list for a period, pre-filled with current or default statuses. */
    @Transactional(readOnly = true)
    public Roster roster(Long entryId, LocalDate date) {
        Ctx ctx = context(entryId, date);
        Map<Long, AttendanceStatus> existing = ctx.session == null ? Map.of()
                : records.findBySessionId(ctx.session.getId()).stream()
                    .collect(Collectors.toMap(r -> r.getStudent().getId(), AttendanceRecord::getStatus));
        Map<Long, LeaveType> onLeave = leavesOn(ctx.cls.getId(), date);
        List<RosterStudent> list = students.findByClassSectionIdOrderByRollNoAsc(ctx.cls.getId()).stream()
                .filter(s -> s.getUser().isActive())
                .map(s -> new RosterStudent(s.getId(), s.getRollNo(), s.getUser().getName(),
                        existing.getOrDefault(s.getId(), defaultStatus(onLeave.get(s.getId()))).name(),
                        onLeave.containsKey(s.getId()) ? onLeave.get(s.getId()).name() : null))
                .toList();
        boolean locked = ctx.session != null && isLocked(ctx.session);
        return new Roster(ctx.session == null ? null : ctx.session.getId(),
                ctx.session == null ? null : (locked ? SessionStatus.LOCKED : ctx.session.getStatus()).name(),
                locked, canWrite(ctx), ctx.session == null ? null : ctx.session.getMarkedAt(),
                period(ctx), list);
    }

    private boolean canWrite(Ctx ctx) {
        if (ctx.isDeptEditor) return true;
        if (ctx.session == null) return withinFirstMarkWindow(ctx.date);
        return !isLocked(ctx.session);
    }

    /** Faculty may take attendance today, or catch up within the lock window (e.g. yesterday with 24h). */
    private boolean withinFirstMarkWindow(LocalDate date) {
        long days = Math.max(0, lockAfter.toHours() / 24);
        return !date.isBefore(LocalDate.now(clock).minusDays(days));
    }

    @Transactional
    public SessionView mark(Requests.MarkAttendance req) {
        Ctx ctx = context(req.entryId(), req.date());
        AuthUser u = AuthContext.current();
        boolean newSession = ctx.session == null;
        boolean lockedEdit = !newSession && isLocked(ctx.session);
        if (newSession && !ctx.isDeptEditor && !withinFirstMarkWindow(req.date())) {
            throw ApiException.forbidden("The marking window for " + req.date() + " has passed; ask the HOD to record it");
        }
        if (lockedEdit && !ctx.isDeptEditor) {
            throw ApiException.forbidden("Attendance is locked; only the HOD can edit it now");
        }

        List<Student> classStudents = students.findByClassSectionIdOrderByRollNoAsc(ctx.cls.getId()).stream()
                .filter(s -> s.getUser().isActive()).toList();
        Map<Long, Student> byId = classStudents.stream().collect(Collectors.toMap(Student::getId, Function.identity()));
        Map<Long, AttendanceStatus> requested = new LinkedHashMap<>();
        List<String> problems = new ArrayList<>();
        for (Requests.RecordInput r : req.records()) {
            if (!byId.containsKey(r.studentId())) problems.add("Student " + r.studentId() + " is not in " + ctx.cls.getCode());
            else if (requested.put(r.studentId(), r.status()) != null) problems.add("Student " + r.studentId() + " appears more than once");
        }
        if (!problems.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid attendance records", problems);
        if (classStudents.isEmpty()) throw ApiException.badRequest(ctx.cls.getCode() + " has no active students");

        AttendanceSession s = ctx.session;
        Instant now = clock.instant();
        if (newSession) {
            s = new AttendanceSession();
            s.setEntry(ctx.entry);
            s.setClassSection(ctx.cls);
            s.setSubject(ctx.entry.getSubject());
            s.setSlot(ctx.entry.getSlot());
            s.setDate(req.date());
            s.setFaculty(ctx.assigned);
            s.setMarkedAt(now);
            s.setMarkedBy(users.getReferenceById(u.id()));
            sessions.save(s);
        }
        Map<Long, AttendanceRecord> existing = newSession ? new HashMap<>()
                : records.findBySessionId(s.getId()).stream().collect(Collectors.toMap(r -> r.getStudent().getId(), Function.identity()));
        Map<Long, LeaveType> onLeave = leavesOn(ctx.cls.getId(), req.date());
        List<String> changes = new ArrayList<>();
        Set<Student> newlyAbsent = new HashSet<>();
        for (Student st : classStudents) {
            AttendanceRecord r = existing.get(st.getId());
            AttendanceStatus target = requested.containsKey(st.getId()) ? requested.get(st.getId())
                    : r != null ? r.getStatus() : defaultStatus(onLeave.get(st.getId()));
            if (r == null) {
                r = new AttendanceRecord();
                r.setSession(s);
                r.setStudent(st);
                r.setStatus(target);
                records.save(r);
                if (!newSession) changes.add(st.getRollNo() + ": (none) -> " + target);
                if (target == AttendanceStatus.ABSENT) newlyAbsent.add(st);
            } else if (r.getStatus() != target) {
                changes.add(st.getRollNo() + ": " + r.getStatus() + " -> " + target);
                if (target == AttendanceStatus.ABSENT) newlyAbsent.add(st);
                r.setStatus(target);
            }
        }
        Long deptId = ctx.cls.getDepartment().getId();
        if (newSession) {
            audit.log("ATTENDANCE_MARKED", "AttendanceSession", s.getId(), deptId,
                    ctx.cls.getCode() + " " + ctx.entry.getSubject().getCode() + " " + req.date() + " P" + ctx.entry.getSlot().getSlotNo());
        } else if (!changes.isEmpty()) {
            audit.log(lockedEdit ? "ATTENDANCE_EDITED_AFTER_LOCK" : "ATTENDANCE_EDITED", "AttendanceSession", s.getId(), deptId,
                    String.join("; ", changes));
        }

        // Real-time: absent students get told immediately; dashboards refresh.
        String subjectCode = ctx.entry.getSubject().getCode();
        for (Student st : newlyAbsent) {
            notifications.notify(st.getUser(), "ATTENDANCE_ABSENT", "Marked absent in " + subjectCode,
                    "You were marked absent in " + ctx.entry.getSubject().getName() + " on " + req.date()
                            + " (period " + ctx.entry.getSlot().getSlotNo() + ")");
            checkShortage(st);
        }
        Map<String, Object> evt = Map.of("departmentId", deptId, "classId", ctx.cls.getId(), "date", req.date().toString(), "sessionId", s.getId());
        notifications.broadcast("dept:" + deptId, "attendance.updated", evt);
        notifications.broadcast("college", "attendance.updated", evt);
        notifications.broadcast("class:" + ctx.cls.getId(), "attendance.updated", evt);
        return view(s);
    }

    @Transactional
    public SessionView lock(Long sessionId) {
        AttendanceSession s = sessions.findById(sessionId).orElseThrow(() -> ApiException.notFound("Attendance session"));
        AuthUser u = access.require(Perm.ATTENDANCE_MARK);
        boolean editor = access.can(u, Perm.ATTENDANCE_EDIT_LOCKED, s.getClassSection().getDepartment().getId());
        if (!editor && !s.getFaculty().getId().equals(u.id())) throw ApiException.forbidden("You cannot lock this session");
        if (s.getStatus() != SessionStatus.LOCKED) {
            s.setStatus(SessionStatus.LOCKED);
            s.setLockedAt(clock.instant());
            audit.log("ATTENDANCE_LOCKED", "AttendanceSession", s.getId(), s.getClassSection().getDepartment().getId(), "manual");
        }
        return view(s);
    }

    /** Auto-lock sessions whose edit window has elapsed. */
    @Scheduled(fixedDelayString = "${app.attendance.lock-check-ms:300000}")
    @Transactional
    public void autoLock() {
        List<AttendanceSession> due = sessions.findByStatusAndMarkedAtBefore(SessionStatus.OPEN, clock.instant().minus(lockAfter));
        Instant now = clock.instant();
        due.forEach(s -> {
            s.setStatus(SessionStatus.LOCKED);
            s.setLockedAt(now);
        });
        if (!due.isEmpty()) log.info("Auto-locked {} attendance session(s)", due.size());
    }

    @Transactional(readOnly = true)
    public List<SessionView> sessions(Long classId, LocalDate date) {
        AuthUser u = AuthContext.current();
        LocalDate d = date == null ? LocalDate.now(clock) : date;
        return sessions.findByClassSectionIdAndDate(classId, d).stream()
                .filter(s -> access.can(u, Perm.ATTENDANCE_VIEW_REPORT, s.getClassSection().getDepartment().getId())
                        || s.getFaculty().getId().equals(u.id()))
                .sorted(Comparator.comparingInt(s -> s.getSlot().getSlotNo()))
                .map(this::view).toList();
    }

    // ------------------------------------------------------------ percentages

    /** "My attendance": the student's own summary, or each child's for a parent. */
    @Transactional(readOnly = true)
    public List<AttendanceSummary> mine() {
        AuthUser u = access.require(Perm.ATTENDANCE_VIEW_OWN);
        return timetables.studentsOf(u).stream().map(s -> summary(s, null, null)).toList();
    }

    @Transactional(readOnly = true)
    public AttendanceSummary studentSummary(Long studentId, LocalDate from, LocalDate to) {
        Student s = students.findById(studentId).orElseThrow(() -> ApiException.notFound("Student"));
        requireStudentAccess(s);
        return summary(s, from, to);
    }

    public void requireStudentAccess(Student s) {
        AuthUser u = AuthContext.current();
        boolean self = s.getUser().getId().equals(u.id()) || (s.getParent() != null && s.getParent().getId().equals(u.id()));
        boolean dept = access.can(u, Perm.ATTENDANCE_VIEW_REPORT, s.getClassSection().getDepartment().getId());
        boolean teaches = u.has(Perm.ATTENDANCE_VIEW_REPORT) && mappings.existsByFacultyIdAndClassSectionId(u.id(), s.getClassSection().getId());
        if (!self && !dept && !teaches) throw ApiException.forbidden("You cannot view this student's attendance");
    }

    public AttendanceSummary summary(Student s, LocalDate from, LocalDate to) {
        List<AttendanceRecord> list = (from == null && to == null) ? records.findByStudentId(s.getId())
                : records.findByStudentIdAndSessionDateBetween(s.getId(), from == null ? LocalDate.MIN : from, to == null ? LocalDate.MAX : to);
        Map<Subject, List<AttendanceRecord>> bySubject = list.stream()
                .collect(Collectors.groupingBy(r -> r.getSession().getSubject(), LinkedHashMap::new, Collectors.toList()));
        List<SubjectAttendance> subjects = bySubject.entrySet().stream()
                .map(en -> {
                    long conducted = en.getValue().size();
                    long attended = en.getValue().stream().filter(r -> r.getStatus().attended()).count();
                    double pct = pct(attended, conducted);
                    return new SubjectAttendance(en.getKey().getId(), en.getKey().getCode(), en.getKey().getName(),
                            conducted, attended, pct, conducted > 0 && pct < threshold);
                })
                .sorted(Comparator.comparing(SubjectAttendance::subjectCode)).toList();
        long conducted = list.size();
        long attended = list.stream().filter(r -> r.getStatus().attended()).count();
        double pct = pct(attended, conducted);
        List<AbsenceView> recent = list.stream().filter(r -> r.getStatus() == AttendanceStatus.ABSENT)
                .sorted(Comparator.comparing((AttendanceRecord r) -> r.getSession().getDate()).reversed())
                .limit(10)
                .map(r -> new AbsenceView(r.getSession().getDate(), r.getSession().getSlot().getSlotNo(),
                        r.getSession().getSubject().getCode(), r.getStatus().name())).toList();
        return new AttendanceSummary(s.getId(), s.getUser().getName(), s.getRollNo(), s.getClassSection().getCode(),
                conducted, attended, pct, conducted > 0 && pct < threshold, threshold, subjects, recent);
    }

    /** Notify the student (and parent) once a day while overall attendance is below the threshold. */
    private void checkShortage(Student st) {
        AttendanceSummary sum = summary(st, null, null);
        if (!sum.shortage()) return;
        Instant since = clock.instant().truncatedTo(ChronoUnit.DAYS);
        String msg = String.format("Your overall attendance is %.1f%%, below the required %.0f%%", sum.percentage(), threshold);
        if (!notifications.sentSince(st.getUser().getId(), "ATTENDANCE_SHORTAGE", since)) {
            notifications.notify(st.getUser(), "ATTENDANCE_SHORTAGE", "Attendance shortage", msg);
        }
        if (st.getParent() != null && !notifications.sentSince(st.getParent().getId(), "ATTENDANCE_SHORTAGE", since)) {
            notifications.notify(st.getParent(), "ATTENDANCE_SHORTAGE", "Attendance shortage: " + st.getUser().getName(),
                    String.format("%s's overall attendance is %.1f%%, below %.0f%%", st.getUser().getName(), sum.percentage(), threshold));
        }
    }

    // ------------------------------------------------------------ helpers

    private Map<Long, LeaveType> leavesOn(Long classId, LocalDate date) {
        Map<Long, LeaveType> m = new HashMap<>();
        for (LeaveRequest l : leaves.findApprovedForClassOn(classId, date)) m.put(l.getStudent().getId(), l.getType());
        return m;
    }

    private static AttendanceStatus defaultStatus(LeaveType leave) {
        if (leave == LeaveType.OD) return AttendanceStatus.OD;
        if (leave == LeaveType.LEAVE) return AttendanceStatus.ABSENT;
        return AttendanceStatus.PRESENT;
    }

    private Period period(Ctx c) {
        TimetableEntry e = c.entry;
        return new Period(e.getId(), c.date, e.getSlot().getSlotNo(), e.getSlot().getStartTime(), e.getSlot().getEndTime(),
                c.cls.getId(), c.cls.getCode(), e.getSubject().getId(), e.getSubject().getCode(), e.getSubject().getName(),
                c.assigned.getId(), c.assigned.getName(), e.getRoom(), c.substitution,
                c.session == null ? null : c.session.getId(), c.session == null ? null : c.session.getStatus().name());
    }

    public SessionView view(AttendanceSession s) {
        List<AttendanceRecord> rs = records.findBySessionId(s.getId());
        Map<AttendanceStatus, Long> counts = rs.stream().collect(Collectors.groupingBy(AttendanceRecord::getStatus, Collectors.counting()));
        boolean locked = isLocked(s);
        return new SessionView(s.getId(), s.getDate(), s.getClassSection().getId(), s.getClassSection().getCode(),
                s.getSubject().getId(), s.getSubject().getCode(), s.getSlot().getSlotNo(), s.getFaculty().getId(),
                s.getFaculty().getName(), locked ? SessionStatus.LOCKED.name() : s.getStatus().name(), locked, s.getMarkedAt(),
                counts.getOrDefault(AttendanceStatus.PRESENT, 0L), counts.getOrDefault(AttendanceStatus.ABSENT, 0L),
                counts.getOrDefault(AttendanceStatus.LATE, 0L), counts.getOrDefault(AttendanceStatus.OD, 0L), rs.size());
    }

    public static double pct(long part, long total) {
        return total == 0 ? 0.0 : Math.round(part * 1000.0 / total) / 10.0;
    }
}
