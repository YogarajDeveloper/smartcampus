package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.ClassView;
import com.smartcampus.backend.dto.Views.FacultySubjectView;
import com.smartcampus.backend.dto.Views.SubjectView;
import com.smartcampus.backend.model.ClassSection;
import com.smartcampus.backend.model.Department;
import com.smartcampus.backend.model.Enums;
import com.smartcampus.backend.model.FacultySubject;
import com.smartcampus.backend.model.Subject;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.ClassSectionRepository;
import com.smartcampus.backend.repo.FacultySubjectRepository;
import com.smartcampus.backend.repo.SubjectRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Classes, subjects and the faculty-subject-class mapping. HODs manage only their department. */
@Service
public class CurriculumService {
    private final ClassSectionRepository classes;
    private final SubjectRepository subjects;
    private final FacultySubjectRepository mappings;
    private final UserRepository users;
    private final SetupService setup;
    private final AccessService access;
    private final AuditService audit;

    public CurriculumService(ClassSectionRepository classes, SubjectRepository subjects, FacultySubjectRepository mappings,
                             UserRepository users, SetupService setup, AccessService access, AuditService audit) {
        this.classes = classes;
        this.subjects = subjects;
        this.mappings = mappings;
        this.users = users;
        this.setup = setup;
        this.access = access;
        this.audit = audit;
    }

    // ---------------- Classes
    @Transactional(readOnly = true)
    public List<ClassView> classes(Long departmentId) {
        Long dept = departmentId != null ? departmentId : visibleDept();
        List<ClassSection> list = dept == null ? classes.findAllByOrderByDepartmentIdAscYearAscSectionAsc()
                : classes.findByDepartmentIdOrderByYearAscSectionAsc(dept);
        return list.stream().map(ClassView::of).toList();
    }

    @Transactional
    public ClassView saveClass(Long id, Requests.ClassSection req) {
        Department d = setup.findDept(req.departmentId());
        access.require(Perm.CLASS_MANAGE, d.getId());
        ClassSection c = id == null ? new ClassSection() : findClass(id);
        if (id != null) access.require(Perm.CLASS_MANAGE, c.getDepartment().getId());
        boolean changed = id == null || !c.getDepartment().getId().equals(d.getId()) || c.getYear() != req.year()
                || !c.getSection().equals(req.section()) || c.getSemester() != req.semester();
        if (changed && classes.existsByDepartmentIdAndYearAndSectionAndSemester(d.getId(), req.year(), req.section(), req.semester())) {
            throw ApiException.field(HttpStatus.CONFLICT, "section", d.getCode() + "-" + req.year() + "-" + req.section()
                    + " semester " + req.semester() + " already exists");
        }
        c.setDepartment(d);
        c.setYear(req.year());
        c.setSection(req.section());
        c.setSemester(req.semester());
        classes.save(c);
        audit.log(id == null ? "CLASS_CREATED" : "CLASS_UPDATED", "Class", c.getId(), d.getId(), c.getCode() + " sem " + c.getSemester());
        return ClassView.of(c);
    }

    @Transactional
    public void deleteClass(Long id) {
        ClassSection c = findClass(id);
        access.require(Perm.CLASS_MANAGE, c.getDepartment().getId());
        classes.delete(c);
        classes.flush();
        audit.log("CLASS_DELETED", "Class", id, c.getDepartment().getId(), c.getCode());
    }

    // ---------------- Subjects
    @Transactional(readOnly = true)
    public List<SubjectView> subjects(Long departmentId, Integer semester) {
        Long dept = departmentId != null ? departmentId : visibleDept();
        List<Subject> list = dept == null ? subjects.findAllByOrderByCodeAsc() : subjects.findByDepartmentIdOrderBySemesterAscCodeAsc(dept);
        return list.stream().filter(s -> semester == null || s.getSemester() == semester).map(SubjectView::of).toList();
    }

    @Transactional
    public SubjectView saveSubject(Long id, Requests.Subject req) {
        Department d = setup.findDept(req.departmentId());
        access.require(Perm.SUBJECT_MANAGE, d.getId());
        Subject s = id == null ? new Subject() : findSubject(id);
        if (id != null) access.require(Perm.SUBJECT_MANAGE, s.getDepartment().getId());
        String code = req.code().trim().toUpperCase(Locale.ROOT);
        if ((id == null || !s.getCode().equalsIgnoreCase(code)) && subjects.existsByCodeIgnoreCase(code)) {
            throw ApiException.field(HttpStatus.CONFLICT, "code", "Subject code " + code + " already exists");
        }
        if (req.type() == Enums.SubjectType.LAB && !code.endsWith("L") && !req.name().toLowerCase(Locale.ROOT).contains("lab")) {
            // Soft convention check keeps lab subjects recognisable in the grid.
            throw ApiException.field(HttpStatus.BAD_REQUEST, "code", "Lab subject codes end with 'L' (e.g. CS301L) or the name contains 'Lab'");
        }
        s.setDepartment(d);
        s.setSemester(req.semester());
        s.setName(req.name().trim());
        s.setCode(code);
        s.setCredits(req.credits());
        s.setType(req.type());
        subjects.save(s);
        audit.log(id == null ? "SUBJECT_CREATED" : "SUBJECT_UPDATED", "Subject", s.getId(), d.getId(), code);
        return SubjectView.of(s);
    }

    @Transactional
    public void deleteSubject(Long id) {
        Subject s = findSubject(id);
        access.require(Perm.SUBJECT_MANAGE, s.getDepartment().getId());
        subjects.delete(s);
        subjects.flush();
        audit.log("SUBJECT_DELETED", "Subject", id, s.getDepartment().getId(), s.getCode());
    }

    // ---------------- Faculty-subject-class
    @Transactional(readOnly = true)
    public List<FacultySubjectView> mappings(Long classId, Long facultyId, Long departmentId) {
        AuthUser u = AuthContext.current();
        Stream<FacultySubject> s;
        if (classId != null) s = mappings.findByClassSectionId(classId).stream();
        else if (facultyId != null) s = mappings.findByFacultyId(facultyId).stream();
        else {
            Long dept = departmentId != null ? departmentId : visibleDept();
            s = dept == null ? mappings.findAll().stream() : mappings.findByClassSectionDepartmentId(dept).stream();
        }
        // Faculty see only their own assignments; HOD their department; global roles everything.
        return s.filter(f -> f.getFaculty().getId().equals(u.id())
                        || access.can(u, Perm.FACULTY_SUBJECT_MANAGE, f.getClassSection().getDepartment().getId())
                        || access.can(u, Perm.TIMETABLE_VIEW, f.getClassSection().getDepartment().getId()))
                .map(FacultySubjectView::of).toList();
    }

    @Transactional
    public FacultySubjectView assign(Requests.FacultySubject req) {
        ClassSection c = findClass(req.classId());
        access.require(Perm.FACULTY_SUBJECT_MANAGE, c.getDepartment().getId());
        Subject s = findSubject(req.subjectId());
        User f = users.findById(req.facultyId()).orElseThrow(() -> ApiException.notFound("Faculty"));
        if (!f.getRole().getPermissions().stream().anyMatch(p -> p.getCode().equals(Perm.ATTENDANCE_MARK))) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "facultyId", f.getName() + " is not a teaching staff member");
        }
        if (!f.isActive()) throw ApiException.field(HttpStatus.BAD_REQUEST, "facultyId", f.getName() + " is not active");
        if (!s.getDepartment().getId().equals(c.getDepartment().getId())) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "subjectId", s.getCode() + " belongs to " + s.getDepartment().getCode()
                    + ", but the class is in " + c.getDepartment().getCode());
        }
        if (s.getSemester() != c.getSemester()) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "subjectId", s.getCode() + " is a semester " + s.getSemester()
                    + " subject; " + c.getCode() + " is in semester " + c.getSemester());
        }
        if (mappings.existsByFacultyIdAndSubjectIdAndClassSectionId(f.getId(), s.getId(), c.getId())) {
            throw ApiException.conflict(f.getName() + " already teaches " + s.getCode() + " to " + c.getCode());
        }
        FacultySubject m = new FacultySubject();
        m.setFaculty(f);
        m.setSubject(s);
        m.setClassSection(c);
        mappings.save(m);
        audit.log("FACULTY_ASSIGNED", "FacultySubject", m.getId(), c.getDepartment().getId(),
                f.getEmail() + " -> " + s.getCode() + " @ " + c.getCode());
        return FacultySubjectView.of(m);
    }

    @Transactional
    public void unassign(Long id) {
        FacultySubject m = mappings.findById(id).orElseThrow(() -> ApiException.notFound("Assignment"));
        access.require(Perm.FACULTY_SUBJECT_MANAGE, m.getClassSection().getDepartment().getId());
        mappings.delete(m);
        audit.log("FACULTY_UNASSIGNED", "FacultySubject", id, m.getClassSection().getDepartment().getId(),
                m.getFaculty().getEmail() + " -> " + m.getSubject().getCode() + " @ " + m.getClassSection().getCode());
    }

    public ClassSection findClass(Long id) {
        return classes.findById(id).orElseThrow(() -> ApiException.notFound("Class"));
    }

    public Subject findSubject(Long id) {
        return subjects.findById(id).orElseThrow(() -> ApiException.notFound("Subject"));
    }

    /** Global roles see everything (null); others default to their own department. */
    private Long visibleDept() {
        AuthUser u = AuthContext.current();
        return u.isGlobal() ? null : u.departmentId();
    }
}
