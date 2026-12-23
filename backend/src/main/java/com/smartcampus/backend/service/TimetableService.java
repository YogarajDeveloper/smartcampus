package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.GridProblem;
import com.smartcampus.backend.dto.Views.Period;
import com.smartcampus.backend.dto.Views.SubstitutionView;
import com.smartcampus.backend.dto.Views.TimetableView;
import com.smartcampus.backend.model.AcademicYear;
import com.smartcampus.backend.model.AttendanceSession;
import com.smartcampus.backend.model.ClassSection;
import com.smartcampus.backend.model.Enums.TimetableStatus;
import com.smartcampus.backend.model.Slot;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.model.Subject;
import com.smartcampus.backend.model.Substitution;
import com.smartcampus.backend.model.Timetable;
import com.smartcampus.backend.model.TimetableEntry;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.AcademicYearRepository;
import com.smartcampus.backend.repo.AttendanceSessionRepository;
import com.smartcampus.backend.repo.FacultySubjectRepository;
import com.smartcampus.backend.repo.SlotRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.SubstitutionRepository;
import com.smartcampus.backend.repo.TimetableEntryRepository;
import com.smartcampus.backend.repo.TimetableRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Timetable lifecycle: DRAFT -> SUBMITTED -> APPROVED (published) or REJECTED -> (edit) -> SUBMITTED.
 * An APPROVED timetable must be reopened (back to DRAFT) before editing.
 */
@Service
public class TimetableService {
    private final TimetableRepository timetables;
    private final TimetableEntryRepository entries;
    private final SlotRepository slots;
    private final UserRepository users;
    private final StudentRepository students;
    private final FacultySubjectRepository mappings;
    private final SubstitutionRepository substitutions;
    private final AttendanceSessionRepository sessions;
    private final AcademicYearRepository years;
    private final CurriculumService curriculum;
    private final AccessService access;
    private final AuditService audit;
    private final NotificationService notifications;
    private final Clock clock;

    public TimetableService(TimetableRepository timetables, TimetableEntryRepository entries, SlotRepository slots,
                            UserRepository users, StudentRepository students, FacultySubjectRepository mappings,
                            SubstitutionRepository substitutions, AttendanceSessionRepository sessions,
                            AcademicYearRepository years, CurriculumService curriculum, AccessService access,
                            AuditService audit, NotificationService notifications, Clock clock) {
        this.timetables = timetables;
        this.entries = entries;
        this.slots = slots;
        this.users = users;
        this.students = students;
        this.mappings = mappings;
        this.substitutions = substitutions;
        this.sessions = sessions;
        this.years = years;
        this.curriculum = curriculum;
        this.access = access;
        this.audit = audit;
        this.notifications = notifications;
        this.clock = clock;
    }

    // ------------------------------------------------------------ read

    @Transactional(readOnly = true)
    public List<TimetableView> list(Long departmentId, String status) {
        AuthUser u = AuthContext.current();
        Stream<Timetable> s = departmentId != null ? timetables.findByClassSectionDepartmentId(departmentId).stream()
                : u.isGlobal() ? timetables.findAll().stream()
                : u.departmentId() == null ? Stream.empty() : timetables.findByClassSectionDepartmentId(u.departmentId()).stream();
        return s.filter(t -> access.can(u, Perm.TIMETABLE_VIEW, deptOf(t)))
                .filter(t -> status == null || status.isBlank() || t.getStatus().name().equalsIgnoreCase(status))
                .sorted(Comparator.comparing((Timetable t) -> t.getClassSection().getCode()))
                .map(t -> TimetableView.of(t, false)).toList();
    }

    @Transactional(readOnly = true)
    public TimetableView get(Long id) {
        Timetable t = find(id);
        if (!canView(AuthContext.current(), t)) throw ApiException.forbidden("You cannot view this timetable");
        return TimetableView.of(t, true);
    }

    /** Department/college viewers see everything; faculty and students only approved timetables they belong to. */
    private boolean canView(AuthUser u, Timetable t) {
        if (access.can(u, Perm.TIMETABLE_VIEW, deptOf(t))) return true;
        if (t.getStatus() != TimetableStatus.APPROVED || !u.has(Perm.TIMETABLE_VIEW_OWN)) return false;
        Long classId = t.getClassSection().getId();
        if (mappings.existsByFacultyIdAndClassSectionId(u.id(), classId)) return true;
        return studentsOf(u).stream().anyMatch(s -> s.getClassSection().getId().equals(classId));
    }

    // ------------------------------------------------------------ create / edit

    @Transactional
    public TimetableView create(Requests.CreateTimetable req) {
        ClassSection c = curriculum.findClass(req.classId());
        access.require(Perm.TIMETABLE_EDIT, c.getDepartment().getId());
        AcademicYear ay = req.academicYearId() == null
                ? years.findFirstByCurrentTrue().orElseThrow(() -> ApiException.badRequest("No current academic year is configured"))
                : years.findById(req.academicYearId()).orElseThrow(() -> ApiException.notFound("Academic year"));
        if (timetables.findByClassSectionIdAndAcademicYearId(c.getId(), ay.getId()).isPresent()) {
            throw ApiException.conflict("A timetable for " + c.getCode() + " in " + ay.getLabel() + " already exists");
        }
        Timetable t = new Timetable();
        t.setClassSection(c);
        t.setAcademicYear(ay);
        timetables.save(t);
        audit.log("TIMETABLE_CREATED", "Timetable", t.getId(), c.getDepartment().getId(), c.getCode() + " " + ay.getLabel());
        return TimetableView.of(t, true);
    }

    /**
     * Replace the whole grid (what the drag-and-drop builder sends). Validates every cell and
     * blocks the save when a faculty member or room is double-booked in another class at the same time.
     */
    @Transactional
    public TimetableView saveEntries(Long id, Requests.SaveEntries req) {
        Timetable t = find(id);
        access.require(Perm.TIMETABLE_EDIT, deptOf(t));
        if (t.getStatus() == TimetableStatus.SUBMITTED) throw ApiException.conflict("Timetable is awaiting approval and cannot be edited");
        if (t.getStatus() == TimetableStatus.APPROVED) throw ApiException.conflict("Timetable is approved; reopen it before editing");

        List<Requests.EntryInput> input = Requests.nonNull(req.entries());
        ClassSection c = t.getClassSection();
        Map<Long, Slot> slotById = slots.findAll().stream().collect(Collectors.toMap(Slot::getId, s -> s));
        List<GridProblem> invalid = new ArrayList<>();
        List<GridProblem> clashes = new ArrayList<>();
        Set<String> cells = new HashSet<>();
        Map<Long, Subject> subjectCache = new HashMap<>();
        Map<Long, User> facultyCache = new HashMap<>();

        for (int i = 0; i < input.size(); i++) {
            Requests.EntryInput e = input.get(i);
            Slot slot = slotById.get(e.slotId());
            Integer slotNo = slot == null ? null : slot.getSlotNo();
            if (slot == null) { invalid.add(new GridProblem(i, e.day(), null, "INVALID", "Slot " + e.slotId() + " does not exist")); continue; }
            if (!cells.add(e.day() + "#" + e.slotId())) {
                invalid.add(new GridProblem(i, e.day(), slotNo, "INVALID", "Two subjects placed in " + e.day() + " period " + slotNo));
                continue;
            }
            Subject subject = subjectCache.computeIfAbsent(e.subjectId(), k -> curriculumSubjectOrNull(k));
            if (subject == null) { invalid.add(new GridProblem(i, e.day(), slotNo, "INVALID", "Subject " + e.subjectId() + " does not exist")); continue; }
            if (!subject.getDepartment().getId().equals(c.getDepartment().getId()) || subject.getSemester() != c.getSemester()) {
                invalid.add(new GridProblem(i, e.day(), slotNo, "INVALID", subject.getCode() + " is not a semester "
                        + c.getSemester() + " subject of " + c.getDepartment().getCode()));
                continue;
            }
            User faculty = facultyCache.computeIfAbsent(e.facultyId(), k -> users.findById(k).orElse(null));
            if (faculty == null) { invalid.add(new GridProblem(i, e.day(), slotNo, "INVALID", "Faculty " + e.facultyId() + " does not exist")); continue; }
            if (!mappings.existsByFacultyIdAndSubjectIdAndClassSectionId(faculty.getId(), subject.getId(), c.getId())) {
                invalid.add(new GridProblem(i, e.day(), slotNo, "INVALID", faculty.getName() + " is not assigned to teach "
                        + subject.getCode() + " for " + c.getCode()));
                continue;
            }
            Long ayId = t.getAcademicYear().getId();
            for (TimetableEntry other : entries.findFacultyClashes(ayId, t.getId(), e.day(), slot.getId(), faculty.getId())) {
                clashes.add(new GridProblem(i, e.day(), slotNo, "FACULTY_CLASH", faculty.getName() + " already teaches "
                        + other.getTimetable().getClassSection().getCode() + " on " + e.day() + " period " + slotNo));
            }
            for (TimetableEntry other : entries.findRoomClashes(ayId, t.getId(), e.day(), slot.getId(), e.room().trim())) {
                clashes.add(new GridProblem(i, e.day(), slotNo, "ROOM_CLASH", "Room " + e.room().trim() + " is used by "
                        + other.getTimetable().getClassSection().getCode() + " on " + e.day() + " period " + slotNo));
            }
        }
        if (!invalid.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, invalid.size() + " cell(s) are invalid", invalid);
        if (!clashes.isEmpty()) throw new ApiException(HttpStatus.CONFLICT, clashes.size() + " clash(es) found; timetable not saved", clashes);

        // Diff by (day, slot) so existing entries keep their ids (attendance/substitutions reference them).
        Map<String, TimetableEntry> existing = new HashMap<>();
        t.getEntries().forEach(x -> existing.put(x.getDay() + "#" + x.getSlot().getId(), x));
        Set<String> keep = new HashSet<>();
        for (Requests.EntryInput e : input) {
            String key = e.day() + "#" + e.slotId();
            keep.add(key);
            TimetableEntry x = existing.get(key);
            if (x == null) {
                x = new TimetableEntry();
                x.setTimetable(t);
                x.setDay(e.day());
                x.setSlot(slotById.get(e.slotId()));
                t.getEntries().add(x);
            }
            x.setSubject(subjectCache.get(e.subjectId()));
            x.setFaculty(facultyCache.get(e.facultyId()));
            x.setRoom(e.room().trim());
        }
        List<TimetableEntry> removed = t.getEntries().stream()
                .filter(x -> !keep.contains(x.getDay() + "#" + x.getSlot().getId()) && x.getId() != null).toList();
        if (!removed.isEmpty()) {
            List<Long> ids = removed.stream().map(TimetableEntry::getId).toList();
            // Attendance history stays (it carries its own class/subject/slot copy); only the link is dropped.
            sessions.findByEntryIdIn(ids).forEach(s -> s.setEntry(null));
            substitutions.findByEntryTimetableId(t.getId()).stream()
                    .filter(s -> ids.contains(s.getEntry().getId())).forEach(substitutions::delete);
        }
        t.getEntries().removeIf(x -> !keep.contains(x.getDay() + "#" + x.getSlot().getId()));
        if (t.getStatus() == TimetableStatus.REJECTED) t.setStatus(TimetableStatus.DRAFT);
        timetables.save(t);
        audit.log("TIMETABLE_SAVED", "Timetable", t.getId(), deptOf(t), input.size() + " entries");
        return TimetableView.of(t, true);
    }

    private Subject curriculumSubjectOrNull(Long id) {
        try {
            return curriculum.findSubject(id);
        } catch (ApiException e) {
            return null;
        }
    }

    // ------------------------------------------------------------ workflow

    @Transactional
    public TimetableView submit(Long id) {
        Timetable t = find(id);
        access.require(Perm.TIMETABLE_SUBMIT, deptOf(t));
        if (t.getStatus() != TimetableStatus.DRAFT && t.getStatus() != TimetableStatus.REJECTED) {
            throw ApiException.conflict("Only draft or rejected timetables can be submitted (current: " + t.getStatus() + ")");
        }
        if (t.getEntries().isEmpty()) throw ApiException.badRequest("Add at least one period before submitting");
        t.setStatus(TimetableStatus.SUBMITTED);
        t.setSubmittedAt(clock.instant());
        t.setRemarks(null);
        audit.log("TIMETABLE_SUBMITTED", "Timetable", id, deptOf(t), t.getClassSection().getCode());
        notifications.notifyPermissionHolders(Perm.TIMETABLE_APPROVE, "TIMETABLE_SUBMITTED", "Timetable awaiting approval",
                t.getClassSection().getCode() + " (" + t.getAcademicYear().getLabel() + ") was submitted for approval");
        return TimetableView.of(t, true);
    }

    @Transactional
    public TimetableView approve(Long id, String remarks) {
        Timetable t = find(id);
        AuthUser u = access.require(Perm.TIMETABLE_APPROVE, deptOf(t));
        if (t.getStatus() != TimetableStatus.SUBMITTED) throw ApiException.conflict("Only submitted timetables can be approved");
        t.setStatus(TimetableStatus.APPROVED);
        t.setReviewedBy(users.getReferenceById(u.id()));
        t.setReviewedAt(clock.instant());
        t.setRemarks(UserService.blankToNull(remarks));
        audit.log("TIMETABLE_APPROVED", "Timetable", id, deptOf(t), t.getClassSection().getCode());
        publishChange(t, "TIMETABLE_PUBLISHED", "Timetable published",
                "The timetable for " + t.getClassSection().getCode() + " is now published");
        return TimetableView.of(t, true);
    }

    @Transactional
    public TimetableView reject(Long id, String remarks) {
        Timetable t = find(id);
        AuthUser u = access.require(Perm.TIMETABLE_APPROVE, deptOf(t));
        if (t.getStatus() != TimetableStatus.SUBMITTED) throw ApiException.conflict("Only submitted timetables can be rejected");
        if (UserService.blankToNull(remarks) == null) throw ApiException.field(HttpStatus.BAD_REQUEST, "remarks", "Remarks are required when rejecting");
        t.setStatus(TimetableStatus.REJECTED);
        t.setReviewedBy(users.getReferenceById(u.id()));
        t.setReviewedAt(clock.instant());
        t.setRemarks(remarks.trim());
        audit.log("TIMETABLE_REJECTED", "Timetable", id, deptOf(t), remarks);
        User hod = t.getClassSection().getDepartment().getHod();
        notifications.notify(hod, "TIMETABLE_REJECTED", "Timetable rejected",
                t.getClassSection().getCode() + ": " + remarks.trim());
        return TimetableView.of(t, true);
    }

    @Transactional
    public TimetableView reopen(Long id) {
        Timetable t = find(id);
        access.require(Perm.TIMETABLE_EDIT, deptOf(t));
        if (t.getStatus() != TimetableStatus.APPROVED) throw ApiException.conflict("Only approved timetables can be reopened");
        t.setStatus(TimetableStatus.DRAFT);
        audit.log("TIMETABLE_REOPENED", "Timetable", id, deptOf(t), t.getClassSection().getCode());
        publishChange(t, "TIMETABLE_CHANGED", "Timetable under revision",
                "The timetable for " + t.getClassSection().getCode() + " is being revised by the HOD");
        return TimetableView.of(t, true);
    }

    /** Notify students + faculty of the class, and push a live refresh to the class room. */
    private void publishChange(Timetable t, String type, String title, String message) {
        ClassSection c = t.getClassSection();
        List<User> targets = new ArrayList<>();
        students.findByClassSectionIdOrderByRollNoAsc(c.getId()).forEach(s -> {
            targets.add(s.getUser());
            if (s.getParent() != null) targets.add(s.getParent());
        });
        t.getEntries().forEach(e -> targets.add(e.getFaculty()));
        if (c.getDepartment().getHod() != null) targets.add(c.getDepartment().getHod());
        notifications.notifyAll(targets, type, title, message);
        notifications.broadcast("class:" + c.getId(), "timetable.updated", Map.of("timetableId", t.getId(), "classId", c.getId(), "status", t.getStatus().name()));
        notifications.broadcast("dept:" + c.getDepartment().getId(), "timetable.updated", Map.of("timetableId", t.getId(), "classId", c.getId(), "status", t.getStatus().name()));
    }

    // ------------------------------------------------------------ substitution

    @Transactional
    public SubstitutionView assignSubstitute(Requests.SubstitutionInput req) {
        TimetableEntry e = entries.findById(req.entryId()).orElseThrow(() -> ApiException.notFound("Timetable entry"));
        Timetable t = e.getTimetable();
        AuthUser u = access.require(Perm.SUBSTITUTION_MANAGE, deptOf(t));
        if (t.getStatus() != TimetableStatus.APPROVED) throw ApiException.conflict("Substitutes can only be assigned on an approved timetable");
        LocalDate today = LocalDate.now(clock);
        if (req.date().isBefore(today)) throw ApiException.field(HttpStatus.BAD_REQUEST, "date", "Date cannot be in the past");
        if (req.date().getDayOfWeek() != e.getDay()) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "date", "This period is on " + e.getDay() + " but " + req.date() + " is a " + req.date().getDayOfWeek());
        }
        if (!t.getAcademicYear().contains(req.date())) throw ApiException.field(HttpStatus.BAD_REQUEST, "date", "Date is outside the academic year");
        User sub = users.findById(req.substituteId()).orElseThrow(() -> ApiException.notFound("Substitute faculty"));
        if (!sub.isActive() || sub.getRole().getPermissions().stream().noneMatch(p -> p.getCode().equals(Perm.ATTENDANCE_MARK))) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "substituteId", sub.getName() + " cannot take classes");
        }
        if (sub.getId().equals(e.getFaculty().getId())) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "substituteId", "Substitute must be a different faculty member");
        }
        if (substitutions.findByEntryIdAndDate(e.getId(), req.date()).isPresent()) {
            throw ApiException.conflict("A substitute is already assigned for this period on " + req.date());
        }
        // Is the substitute busy at that time? (own class not handed to someone else, or another substitution)
        boolean busyOwn = entries.findApprovedForFacultyAt(sub.getId(), e.getDay(), e.getSlot().getId()).stream()
                .anyMatch(own -> substitutions.findByEntryIdAndDate(own.getId(), req.date()).isEmpty());
        boolean busySub = !substitutions.findBySubstituteIdAndDateAndEntrySlotId(sub.getId(), req.date(), e.getSlot().getId()).isEmpty();
        if (busyOwn || busySub) {
            throw ApiException.conflict(sub.getName() + " is already teaching during period " + e.getSlot().getSlotNo() + " on " + req.date());
        }
        Substitution s = new Substitution();
        s.setEntry(e);
        s.setDate(req.date());
        s.setSubstitute(sub);
        s.setReason(UserService.blankToNull(req.reason()));
        s.setAssignedBy(users.getReferenceById(u.id()));
        substitutions.save(s);
        audit.log("SUBSTITUTE_ASSIGNED", "Substitution", s.getId(), deptOf(t),
                e.getFaculty().getEmail() + " -> " + sub.getEmail() + " on " + req.date() + " P" + e.getSlot().getSlotNo());
        String what = e.getSubject().getCode() + " for " + t.getClassSection().getCode() + " on " + req.date()
                + " (period " + e.getSlot().getSlotNo() + ", room " + e.getRoom() + ")";
        notifications.notify(sub, "SUBSTITUTION", "Substitute class assigned", "Please take " + what);
        notifications.notify(e.getFaculty(), "SUBSTITUTION", "Substitute arranged", sub.getName() + " will take " + what);
        return SubstitutionView.of(s);
    }

    @Transactional(readOnly = true)
    public List<SubstitutionView> listSubstitutions(LocalDate date) {
        AuthUser u = AuthContext.current();
        LocalDate d = date == null ? LocalDate.now(clock) : date;
        return substitutions.findByDate(d).stream()
                .filter(s -> access.can(u, Perm.SUBSTITUTION_MANAGE, deptOf(s.getEntry().getTimetable()))
                        || s.getSubstitute().getId().equals(u.id()) || s.getEntry().getFaculty().getId().equals(u.id()))
                .map(SubstitutionView::of).toList();
    }

    @Transactional
    public void removeSubstitution(Long id) {
        Substitution s = substitutions.findById(id).orElseThrow(() -> ApiException.notFound("Substitution"));
        access.require(Perm.SUBSTITUTION_MANAGE, deptOf(s.getEntry().getTimetable()));
        substitutions.delete(s);
        audit.log("SUBSTITUTE_REMOVED", "Substitution", id, deptOf(s.getEntry().getTimetable()), s.getSubstitute().getEmail());
        notifications.notify(s.getSubstitute(), "SUBSTITUTION", "Substitution cancelled",
                s.getEntry().getSubject().getCode() + " on " + s.getDate() + " no longer needs you");
    }

    // ------------------------------------------------------------ my timetable

    /** "My timetable today" for faculty (incl. substitutions) or the class periods for a student/parent. */
    @Transactional(readOnly = true)
    public List<Period> myDay(LocalDate date) {
        AuthUser u = AuthContext.current();
        LocalDate d = date == null ? LocalDate.now(clock) : date;
        DayOfWeek day = d.getDayOfWeek();
        List<Period> out = new ArrayList<>();
        if (u.has(Perm.ATTENDANCE_MARK)) {
            for (TimetableEntry e : entries.findApprovedForFaculty(u.id())) {
                if (e.getDay() != day) continue;
                Substitution s = substitutions.findByEntryIdAndDate(e.getId(), d).orElse(null);
                if (s != null) continue; // handed to a substitute today
                out.add(period(e, d, e.getFaculty(), false));
            }
            for (Substitution s : substitutions.findBySubstituteIdAndDate(u.id(), d)) {
                out.add(period(s.getEntry(), d, s.getSubstitute(), true));
            }
        }
        for (Student st : studentsOf(u)) {
            for (TimetableEntry e : entries.findApprovedForClass(st.getClassSection().getId())) {
                if (e.getDay() != day) continue;
                Substitution s = substitutions.findByEntryIdAndDate(e.getId(), d).orElse(null);
                out.add(period(e, d, s == null ? e.getFaculty() : s.getSubstitute(), s != null));
            }
        }
        out.sort(Comparator.comparingInt(Period::slotNo).thenComparing(Period::classCode));
        return out;
    }

    /** Full approved week: the student's class timetable, or every period a faculty member teaches. */
    @Transactional(readOnly = true)
    public List<com.smartcampus.backend.dto.Views.EntryView> myWeek() {
        AuthUser u = access.require(Perm.TIMETABLE_VIEW_OWN);
        List<TimetableEntry> list = new ArrayList<>();
        if (u.has(Perm.ATTENDANCE_MARK)) list.addAll(entries.findApprovedForFaculty(u.id()));
        studentsOf(u).forEach(s -> list.addAll(entries.findApprovedForClass(s.getClassSection().getId())));
        return list.stream().distinct()
                .sorted(Comparator.comparing(TimetableEntry::getDay).thenComparing(e -> e.getSlot().getSlotNo()))
                .map(com.smartcampus.backend.dto.Views.EntryView::of).toList();
    }

    private Period period(TimetableEntry e, LocalDate d, User teacher, boolean substitution) {
        ClassSection c = e.getTimetable().getClassSection();
        AttendanceSession s = sessions.findByClassSectionIdAndSlotIdAndDate(c.getId(), e.getSlot().getId(), d).orElse(null);
        return new Period(e.getId(), d, e.getSlot().getSlotNo(), e.getSlot().getStartTime(), e.getSlot().getEndTime(),
                c.getId(), c.getCode(), e.getSubject().getId(), e.getSubject().getCode(), e.getSubject().getName(),
                teacher.getId(), teacher.getName(), e.getRoom(), substitution,
                s == null ? null : s.getId(), s == null ? null : s.getStatus().name());
    }

    /** The student record(s) a user can see as "mine": themselves, or their children. */
    public List<Student> studentsOf(AuthUser u) {
        List<Student> list = new ArrayList<>();
        students.findByUserId(u.id()).ifPresent(list::add);
        list.addAll(students.findByParentId(u.id()));
        return list;
    }

    private Timetable find(Long id) {
        return timetables.findById(id).orElseThrow(() -> ApiException.notFound("Timetable"));
    }

    static Long deptOf(Timetable t) {
        return t.getClassSection().getDepartment().getId();
    }
}
