package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Views.AttendanceSummary;
import com.smartcampus.backend.dto.Views.ReportTable;
import com.smartcampus.backend.model.AttendanceRecord;
import com.smartcampus.backend.model.ClassSection;
import com.smartcampus.backend.model.Department;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.model.Subject;
import com.smartcampus.backend.repo.AttendanceRecordRepository;
import com.smartcampus.backend.repo.ClassSectionRepository;
import com.smartcampus.backend.repo.DepartmentRepository;
import com.smartcampus.backend.repo.FacultySubjectRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Attendance reports by student, subject (class+subject), class, department and college. */
@Service
public class ReportService {
    private final AttendanceRecordRepository records;
    private final StudentRepository students;
    private final ClassSectionRepository classes;
    private final DepartmentRepository departments;
    private final FacultySubjectRepository mappings;
    private final AttendanceService attendance;
    private final CurriculumService curriculum;
    private final AccessService access;

    public ReportService(AttendanceRecordRepository records, StudentRepository students, ClassSectionRepository classes,
                         DepartmentRepository departments, FacultySubjectRepository mappings, AttendanceService attendance,
                         CurriculumService curriculum, AccessService access) {
        this.records = records;
        this.students = students;
        this.classes = classes;
        this.departments = departments;
        this.mappings = mappings;
        this.attendance = attendance;
        this.curriculum = curriculum;
        this.access = access;
    }

    @Transactional(readOnly = true)
    public ReportTable build(String type, Long id, Long subjectId, LocalDate from, LocalDate to) {
        if (from != null && to != null && to.isBefore(from)) throw ApiException.badRequest("'to' must be on or after 'from'");
        String t = type == null ? "" : type.trim().toLowerCase();
        return switch (t) {
            case "student" -> student(require(id, "student"), from, to);
            case "class" -> classReport(require(id, "class"), subjectId, from, to);
            case "subject" -> {
                if (subjectId == null) throw ApiException.badRequest("subjectId is required for a subject report");
                yield classReport(require(id, "class"), subjectId, from, to);
            }
            case "department" -> department(require(id, "department"), from, to);
            case "college" -> college(from, to);
            default -> throw ApiException.badRequest("Report type must be one of: student, subject, class, department, college");
        };
    }

    private static Long require(Long id, String what) {
        if (id == null) throw ApiException.badRequest("id of the " + what + " is required");
        return id;
    }

    private ReportTable student(Long studentId, LocalDate from, LocalDate to) {
        AttendanceSummary s = attendance.studentSummary(studentId, from, to);
        List<List<Object>> rows = new ArrayList<>();
        s.subjects().forEach(x -> rows.add(List.of(x.subjectCode(), x.subjectName(), x.conducted(), x.attended(), x.percentage(), x.shortage() ? "SHORTAGE" : "OK")));
        rows.add(List.of("TOTAL", "", s.conducted(), s.attended(), s.percentage(), s.shortage() ? "SHORTAGE" : "OK"));
        return new ReportTable("Attendance - " + s.studentName() + " (" + s.rollNo() + ")", s.classCode() + range(from, to),
                List.of("Subject code", "Subject", "Conducted", "Attended", "%", "Status"), rows);
    }

    private ReportTable classReport(Long classId, Long subjectId, LocalDate from, LocalDate to) {
        ClassSection c = curriculum.findClass(classId);
        AuthUser u = AuthContext.current();
        boolean teaches = u.has(Perm.ATTENDANCE_VIEW_REPORT) && mappings.existsByFacultyIdAndClassSectionId(u.id(), classId);
        if (!teaches) access.require(Perm.ATTENDANCE_VIEW_REPORT, c.getDepartment().getId());
        Subject subject = subjectId == null ? null : curriculum.findSubject(subjectId);
        Predicate<AttendanceRecord> filter = inRange(from, to).and(r -> subject == null || r.getSession().getSubject().getId().equals(subject.getId()));
        Map<Long, List<AttendanceRecord>> byStudent = records.findBySessionClassSectionId(classId).stream().filter(filter)
                .collect(Collectors.groupingBy(r -> r.getStudent().getId()));
        List<List<Object>> rows = new ArrayList<>();
        for (Student s : students.findByClassSectionIdOrderByRollNoAsc(classId)) {
            List<AttendanceRecord> rs = byStudent.getOrDefault(s.getId(), List.of());
            long conducted = rs.size();
            long attended = rs.stream().filter(r -> r.getStatus().attended()).count();
            double pct = AttendanceService.pct(attended, conducted);
            rows.add(List.of(s.getRollNo(), s.getUser().getName(), conducted, attended, pct,
                    conducted > 0 && pct < attendance.threshold() ? "SHORTAGE" : "OK"));
        }
        String title = "Attendance - " + c.getCode() + (subject == null ? "" : " - " + subject.getCode() + " " + subject.getName());
        return new ReportTable(title, "Semester " + c.getSemester() + range(from, to),
                List.of("Roll no", "Student", "Conducted", "Attended", "%", "Status"), rows);
    }

    private ReportTable department(Long deptId, LocalDate from, LocalDate to) {
        Department d = departments.findById(deptId).orElseThrow(() -> ApiException.notFound("Department"));
        access.require(Perm.ATTENDANCE_VIEW_REPORT, deptId);
        Map<Long, List<AttendanceRecord>> byClass = records.findBySessionClassSectionDepartmentId(deptId).stream()
                .filter(inRange(from, to)).collect(Collectors.groupingBy(r -> r.getSession().getClassSection().getId()));
        List<List<Object>> rows = new ArrayList<>();
        for (ClassSection c : classes.findByDepartmentIdOrderByYearAscSectionAsc(deptId)) {
            List<AttendanceRecord> rs = byClass.getOrDefault(c.getId(), List.of());
            List<Student> list = students.findByClassSectionIdOrderByRollNoAsc(c.getId());
            long shortage = list.stream().filter(s -> {
                List<AttendanceRecord> mine = rs.stream().filter(r -> r.getStudent().getId().equals(s.getId())).toList();
                return !mine.isEmpty() && AttendanceService.pct(mine.stream().filter(r -> r.getStatus().attended()).count(), mine.size()) < attendance.threshold();
            }).count();
            long attended = rs.stream().filter(r -> r.getStatus().attended()).count();
            rows.add(List.of(c.getCode(), c.getSemester(), list.size(), rs.size(), attended, AttendanceService.pct(attended, rs.size()), shortage));
        }
        return new ReportTable("Attendance - " + d.getName(), d.getCode() + range(from, to),
                List.of("Class", "Semester", "Students", "Records", "Attended", "%", "Students below threshold"), rows);
    }

    private ReportTable college(LocalDate from, LocalDate to) {
        access.requireGlobal(Perm.ATTENDANCE_VIEW_REPORT);
        List<List<Object>> rows = new ArrayList<>();
        departments.findAll().stream().sorted(Comparator.comparing(Department::getCode)).forEach(d -> {
            List<AttendanceRecord> rs = records.findBySessionClassSectionDepartmentId(d.getId()).stream().filter(inRange(from, to)).toList();
            long attended = rs.stream().filter(r -> r.getStatus().attended()).count();
            rows.add(List.of(d.getCode(), d.getName(), students.countByClassSectionDepartmentId(d.getId()), rs.size(), attended,
                    AttendanceService.pct(attended, rs.size())));
        });
        return new ReportTable("Attendance - College", range(from, to).replaceFirst("^ \\| ", ""),
                List.of("Code", "Department", "Students", "Records", "Attended", "%"), rows);
    }

    private static Predicate<AttendanceRecord> inRange(LocalDate from, LocalDate to) {
        return r -> (from == null || !r.getSession().getDate().isBefore(from)) && (to == null || !r.getSession().getDate().isAfter(to));
    }

    private static String range(LocalDate from, LocalDate to) {
        if (from == null && to == null) return " | All dates";
        return " | " + (from == null ? "start" : from) + " to " + (to == null ? "today" : to);
    }
}
