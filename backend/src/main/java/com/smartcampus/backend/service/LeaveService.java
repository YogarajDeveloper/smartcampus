package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.LeaveView;
import com.smartcampus.backend.model.AttendanceRecord;
import com.smartcampus.backend.model.Enums.AttendanceStatus;
import com.smartcampus.backend.model.Enums.LeaveStatus;
import com.smartcampus.backend.model.Enums.LeaveType;
import com.smartcampus.backend.model.FacultySubject;
import com.smartcampus.backend.model.LeaveRequest;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.AttendanceRecordRepository;
import com.smartcampus.backend.repo.FacultySubjectRepository;
import com.smartcampus.backend.repo.LeaveRequestRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Leave / On-Duty: the student applies; a faculty member teaching the class or the HOD decides. */
@Service
public class LeaveService {
    private final LeaveRequestRepository leaves;
    private final StudentRepository students;
    private final FacultySubjectRepository mappings;
    private final AttendanceRecordRepository records;
    private final UserRepository users;
    private final AccessService access;
    private final AuditService audit;
    private final NotificationService notifications;
    private final Clock clock;

    public LeaveService(LeaveRequestRepository leaves, StudentRepository students, FacultySubjectRepository mappings,
                        AttendanceRecordRepository records, UserRepository users, AccessService access, AuditService audit,
                        NotificationService notifications, Clock clock) {
        this.leaves = leaves;
        this.students = students;
        this.mappings = mappings;
        this.records = records;
        this.users = users;
        this.access = access;
        this.audit = audit;
        this.notifications = notifications;
        this.clock = clock;
    }

    @Transactional
    public LeaveView apply(Requests.LeaveApply req) {
        AuthUser u = access.require(Perm.LEAVE_APPLY);
        Student s = students.findByUserId(u.id()).orElseThrow(() -> ApiException.forbidden("Only students can apply for leave/OD"));
        LocalDate today = LocalDate.now(clock);
        if (req.fromDate().isBefore(today.minusDays(7))) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "fromDate", "Requests can be backdated by at most 7 days");
        }
        if (req.toDate().isAfter(today.plusDays(90))) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "toDate", "Requests can be at most 90 days ahead");
        }
        if (!leaves.findOverlapping(s.getId(), req.fromDate(), req.toDate()).isEmpty()) {
            throw ApiException.conflict("You already have a pending or approved request overlapping these dates");
        }
        LeaveRequest l = new LeaveRequest();
        l.setStudent(s);
        l.setType(req.type());
        l.setFromDate(req.fromDate());
        l.setToDate(req.toDate());
        l.setReason(req.reason().trim());
        leaves.save(l);
        Long deptId = s.getClassSection().getDepartment().getId();
        audit.log("LEAVE_APPLIED", "LeaveRequest", l.getId(), deptId, req.type() + " " + req.fromDate() + ".." + req.toDate());
        notifications.notify(s.getClassSection().getDepartment().getHod(), "LEAVE_REQUEST",
                req.type() + " request from " + u.name(), s.getClassSection().getCode() + ", " + req.fromDate() + " to " + req.toDate());
        return LeaveView.of(l);
    }

    @Transactional(readOnly = true)
    public List<LeaveView> list(String status) {
        AuthUser u = AuthContext.current();
        Stream<LeaveRequest> s;
        Student self = students.findByUserId(u.id()).orElse(null);
        List<Student> children = students.findByParentId(u.id());
        if (self != null) s = leaves.findByStudentIdOrderByCreatedAtDesc(self.getId()).stream();
        else if (!children.isEmpty()) s = children.stream().flatMap(c -> leaves.findByStudentIdOrderByCreatedAtDesc(c.getId()).stream());
        else if (u.isGlobal() && u.has(Perm.LEAVE_APPROVE)) s = leaves.findAllByOrderByCreatedAtDesc().stream();
        else if (access.can(u, Perm.LEAVE_APPROVE, u.departmentId())) s = leaves.findByStudentClassSectionDepartmentIdOrderByCreatedAtDesc(u.departmentId()).stream();
        else if (u.has(Perm.LEAVE_APPROVE)) {
            Set<Long> classIds = mappings.findByFacultyId(u.id()).stream().map(f -> f.getClassSection().getId()).collect(Collectors.toSet());
            s = classIds.isEmpty() ? Stream.empty() : leaves.findByStudentClassSectionIdInOrderByCreatedAtDesc(classIds).stream();
        } else s = Stream.empty();
        return s.filter(l -> status == null || status.isBlank() || l.getStatus().name().equalsIgnoreCase(status))
                .map(LeaveView::of).toList();
    }

    @Transactional
    public LeaveView decide(Long id, boolean approve, String remarks) {
        LeaveRequest l = leaves.findById(id).orElseThrow(() -> ApiException.notFound("Leave request"));
        AuthUser u = access.require(Perm.LEAVE_APPROVE);
        Long classId = l.getStudent().getClassSection().getId();
        Long deptId = l.getStudent().getClassSection().getDepartment().getId();
        boolean teaches = mappings.findByFacultyId(u.id()).stream().map(FacultySubject::getClassSection).anyMatch(c -> c.getId().equals(classId));
        if (!access.can(u, Perm.LEAVE_APPROVE, deptId) && !teaches) {
            throw ApiException.forbidden("Only a faculty member teaching this class or the HOD can decide this request");
        }
        if (l.getStatus() != LeaveStatus.PENDING) throw ApiException.conflict("Request was already " + l.getStatus().name().toLowerCase());
        if (!approve && UserService.blankToNull(remarks) == null) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "remarks", "Remarks are required when rejecting");
        }
        l.setStatus(approve ? LeaveStatus.APPROVED : LeaveStatus.REJECTED);
        l.setReviewedBy(users.getReferenceById(u.id()));
        l.setReviewedAt(clock.instant());
        l.setRemarks(UserService.blankToNull(remarks));

        // Approved OD counts as attended: convert absences already recorded in that range.
        List<String> converted = new ArrayList<>();
        if (approve && l.getType() == LeaveType.OD) {
            for (AttendanceRecord r : records.findAbsencesInRange(l.getStudent().getId(), l.getFromDate(), l.getToDate())) {
                r.setStatus(AttendanceStatus.OD);
                converted.add(r.getSession().getDate() + " P" + r.getSession().getSlot().getSlotNo());
            }
        }
        audit.log(approve ? "LEAVE_APPROVED" : "LEAVE_REJECTED", "LeaveRequest", id, deptId,
                converted.isEmpty() ? remarks : "absences converted to OD: " + String.join(", ", converted));
        String title = l.getType() + " request " + (approve ? "approved" : "rejected");
        String msg = l.getFromDate() + " to " + l.getToDate() + (l.getRemarks() == null ? "" : " - " + l.getRemarks());
        notifications.notify(l.getStudent().getUser(), "LEAVE_DECISION", title, msg);
        User parent = l.getStudent().getParent();
        if (parent != null) notifications.notify(parent, "LEAVE_DECISION", title + " (" + l.getStudent().getUser().getName() + ")", msg);
        return LeaveView.of(l);
    }
}
