package com.smartcampus.backend.service;

import com.smartcampus.backend.dto.Views.AttendanceSummary;
import com.smartcampus.backend.dto.Views.ClassToday;
import com.smartcampus.backend.dto.Views.Dashboard;
import com.smartcampus.backend.dto.Views.DeptToday;
import com.smartcampus.backend.dto.Views.Period;
import com.smartcampus.backend.model.AttendanceRecord;
import com.smartcampus.backend.model.ClassSection;
import com.smartcampus.backend.model.Department;
import com.smartcampus.backend.model.Enums.LeaveStatus;
import com.smartcampus.backend.model.Enums.TimetableStatus;
import com.smartcampus.backend.repo.AttendanceRecordRepository;
import com.smartcampus.backend.repo.ClassSectionRepository;
import com.smartcampus.backend.repo.DepartmentRepository;
import com.smartcampus.backend.repo.LeaveRequestRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.TimetableRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** One endpoint, sections chosen by permission: college, department, my periods, my attendance. */
@Service
public class DashboardService {
    private final AttendanceRecordRepository records;
    private final DepartmentRepository departments;
    private final ClassSectionRepository classes;
    private final StudentRepository students;
    private final UserRepository users;
    private final TimetableRepository timetables;
    private final LeaveRequestRepository leaves;
    private final TimetableService timetableService;
    private final AttendanceService attendance;
    private final AccessService access;
    private final Clock clock;

    public DashboardService(AttendanceRecordRepository records, DepartmentRepository departments, ClassSectionRepository classes,
                            StudentRepository students, UserRepository users, TimetableRepository timetables,
                            LeaveRequestRepository leaves, TimetableService timetableService, AttendanceService attendance,
                            AccessService access, Clock clock) {
        this.records = records;
        this.departments = departments;
        this.classes = classes;
        this.students = students;
        this.users = users;
        this.timetables = timetables;
        this.leaves = leaves;
        this.timetableService = timetableService;
        this.attendance = attendance;
        this.access = access;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Dashboard summary() {
        AuthUser u = AuthContext.current();
        LocalDate today = LocalDate.now(clock);
        List<AttendanceRecord> todays = records.findBySessionDate(today);

        Map<String, Object> college = null;
        if (access.can(u, Perm.DASHBOARD_COLLEGE, null)) {
            Map<Long, List<AttendanceRecord>> byDept = todays.stream()
                    .collect(Collectors.groupingBy(r -> r.getSession().getClassSection().getDepartment().getId()));
            List<DeptToday> depts = departments.findAll().stream().sorted(Comparator.comparing(Department::getCode)).map(d -> {
                List<AttendanceRecord> rs = byDept.getOrDefault(d.getId(), List.of());
                long present = rs.stream().filter(r -> r.getStatus().attended()).count();
                return new DeptToday(d.getId(), d.getCode(), d.getName(), present, rs.size(), AttendanceService.pct(present, rs.size()));
            }).toList();
            long present = todays.stream().filter(r -> r.getStatus().attended()).count();
            college = new LinkedHashMap<>();
            college.put("departments", depts);
            college.put("todayPercentage", AttendanceService.pct(present, todays.size()));
            college.put("todayRecords", todays.size());
            college.put("students", students.count());
            college.put("faculty", users.countByRoleName("FACULTY") + users.countByRoleName("HOD"));
            college.put("departmentCount", departments.count());
            college.put("pendingTimetables", timetables.countByStatus(TimetableStatus.SUBMITTED));
        }

        Map<String, Object> department = null;
        if (u.departmentId() != null && access.can(u, Perm.DASHBOARD_DEPARTMENT, u.departmentId())) {
            Long deptId = u.departmentId();
            Map<Long, List<AttendanceRecord>> byClass = todays.stream()
                    .filter(r -> r.getSession().getClassSection().getDepartment().getId().equals(deptId))
                    .collect(Collectors.groupingBy(r -> r.getSession().getClassSection().getId()));
            List<ClassToday> cls = classes.findByDepartmentIdOrderByYearAscSectionAsc(deptId).stream().map((ClassSection c) -> {
                List<AttendanceRecord> rs = byClass.getOrDefault(c.getId(), List.of());
                long present = rs.stream().filter(r -> r.getStatus().attended()).count();
                return new ClassToday(c.getId(), c.getCode(), present, rs.size(), AttendanceService.pct(present, rs.size()));
            }).toList();
            long total = cls.stream().mapToLong(ClassToday::total).sum();
            long present = cls.stream().mapToLong(ClassToday::present).sum();
            department = new LinkedHashMap<>();
            department.put("departmentId", deptId);
            department.put("departmentName", departments.findById(deptId).map(Department::getName).orElse(""));
            department.put("classes", cls);
            department.put("todayPercentage", AttendanceService.pct(present, total));
            department.put("students", students.countByClassSectionDepartmentId(deptId));
            department.put("faculty", users.countByRoleNameAndDepartmentId("FACULTY", deptId));
            department.put("pendingLeaves", leaves.countByStatusAndStudentClassSectionDepartmentId(LeaveStatus.PENDING, deptId));
            department.put("timetables", timetables.findByClassSectionDepartmentId(deptId).stream()
                    .collect(Collectors.groupingBy(t -> t.getStatus().name(), Collectors.counting())));
        }

        List<Period> periods = (u.has(Perm.ATTENDANCE_MARK) || u.has(Perm.TIMETABLE_VIEW_OWN)) ? timetableService.myDay(today) : List.of();
        AttendanceSummary mine = null;
        List<AttendanceSummary> children = List.of();
        if (u.has(Perm.ATTENDANCE_VIEW_OWN)) {
            List<AttendanceSummary> list = attendance.mine();
            boolean isStudent = students.findByUserId(u.id()).isPresent();
            if (isStudent && !list.isEmpty()) mine = list.getFirst();
            else children = list;
        }
        return new Dashboard(u.role(), today, college, department, periods, mine, children);
    }
}
