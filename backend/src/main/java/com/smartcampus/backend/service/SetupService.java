package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.AcademicYearView;
import com.smartcampus.backend.dto.Views.CollegeView;
import com.smartcampus.backend.dto.Views.DepartmentView;
import com.smartcampus.backend.dto.Views.SlotView;
import com.smartcampus.backend.model.AcademicYear;
import com.smartcampus.backend.model.College;
import com.smartcampus.backend.model.Department;
import com.smartcampus.backend.model.Slot;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.AcademicYearRepository;
import com.smartcampus.backend.repo.CollegeRepository;
import com.smartcampus.backend.repo.DepartmentRepository;
import com.smartcampus.backend.repo.SlotRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.Perm;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** College profile, academic years, departments (+HOD assignment) and period slots. */
@Service
public class SetupService {
    private final CollegeRepository colleges;
    private final AcademicYearRepository years;
    private final DepartmentRepository departments;
    private final SlotRepository slots;
    private final UserRepository users;
    private final StudentRepository students;
    private final AccessService access;
    private final AuditService audit;
    private final NotificationService notifications;

    public SetupService(CollegeRepository colleges, AcademicYearRepository years, DepartmentRepository departments,
                        SlotRepository slots, UserRepository users, StudentRepository students, AccessService access,
                        AuditService audit, NotificationService notifications) {
        this.colleges = colleges;
        this.years = years;
        this.departments = departments;
        this.slots = slots;
        this.users = users;
        this.students = students;
        this.access = access;
        this.audit = audit;
        this.notifications = notifications;
    }

    // ---------------- College
    @Transactional(readOnly = true)
    public CollegeView college() {
        return CollegeView.of(colleges.findFirstByOrderByIdAsc().orElse(null));
    }

    @Transactional
    public CollegeView saveCollege(Requests.College req) {
        access.requireGlobal(Perm.COLLEGE_MANAGE);
        College c = colleges.findFirstByOrderByIdAsc().orElseGet(College::new);
        c.setName(req.name().trim());
        c.setCode(req.code().trim());
        c.setAddress(UserService.blankToNull(req.address()));
        c.setPhone(UserService.blankToNull(req.phone()));
        c.setEmail(UserService.blankToNull(req.email()));
        colleges.save(c);
        audit.log("COLLEGE_SAVED", "College", c.getId(), null, c.getName());
        return CollegeView.of(c);
    }

    // ---------------- Academic years
    @Transactional(readOnly = true)
    public List<AcademicYearView> academicYears() {
        return years.findAllByOrderByStartDateDesc().stream().map(AcademicYearView::of).toList();
    }

    @Transactional
    public AcademicYearView createAcademicYear(Requests.AcademicYear req) {
        access.requireGlobal(Perm.ACADEMIC_YEAR_MANAGE);
        if (years.existsByLabel(req.label())) throw ApiException.field(HttpStatus.CONFLICT, "label", "Academic year " + req.label() + " already exists");
        AcademicYear a = new AcademicYear();
        apply(a, req);
        years.save(a);
        if (req.isCurrentYear() || years.count() == 1) makeCurrent(a);
        audit.log("ACADEMIC_YEAR_CREATED", "AcademicYear", a.getId(), null, a.getLabel());
        return AcademicYearView.of(a);
    }

    @Transactional
    public AcademicYearView updateAcademicYear(Long id, Requests.AcademicYear req) {
        access.requireGlobal(Perm.ACADEMIC_YEAR_MANAGE);
        AcademicYear a = years.findById(id).orElseThrow(() -> ApiException.notFound("Academic year"));
        if (!a.getLabel().equals(req.label()) && years.existsByLabel(req.label())) {
            throw ApiException.field(HttpStatus.CONFLICT, "label", "Academic year " + req.label() + " already exists");
        }
        apply(a, req);
        if (req.isCurrentYear()) makeCurrent(a);
        return AcademicYearView.of(a);
    }

    @Transactional
    public AcademicYearView setCurrent(Long id) {
        access.requireGlobal(Perm.ACADEMIC_YEAR_MANAGE);
        AcademicYear a = years.findById(id).orElseThrow(() -> ApiException.notFound("Academic year"));
        makeCurrent(a);
        audit.log("ACADEMIC_YEAR_CURRENT", "AcademicYear", a.getId(), null, a.getLabel());
        return AcademicYearView.of(a);
    }

    private void apply(AcademicYear a, Requests.AcademicYear req) {
        boolean overlaps = years.findAll().stream().anyMatch(o -> !Objects.equals(o.getId(), a.getId())
                && !req.startDate().isAfter(o.getEndDate()) && !req.endDate().isBefore(o.getStartDate()));
        if (overlaps) throw ApiException.field(HttpStatus.CONFLICT, "startDate", "Dates overlap with another academic year");
        if (req.endDate().toEpochDay() - req.startDate().toEpochDay() > 400) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "endDate", "An academic year cannot be longer than about 13 months");
        }
        a.setLabel(req.label());
        a.setStartDate(req.startDate());
        a.setEndDate(req.endDate());
    }

    private void makeCurrent(AcademicYear a) {
        years.findAll().forEach(o -> o.setCurrent(o.getId().equals(a.getId())));
    }

    public AcademicYear currentYear() {
        return years.findFirstByCurrentTrue().orElseThrow(() -> ApiException.badRequest("No current academic year is configured"));
    }

    // ---------------- Departments
    @Transactional(readOnly = true)
    public List<DepartmentView> departments() {
        AuthUser u = AuthContext.current();
        return departments.findAll().stream()
                .filter(d -> access.can(u, Perm.DEPARTMENT_VIEW, d.getId()) || Objects.equals(u.departmentId(), d.getId()))
                .sorted(Comparator.comparing(Department::getCode))
                .map(this::view).toList();
    }

    @Transactional
    public DepartmentView createDepartment(Requests.Department req) {
        access.requireGlobal(Perm.DEPARTMENT_MANAGE);
        String code = req.code().trim().toUpperCase(Locale.ROOT);
        if (departments.existsByCodeIgnoreCase(code)) throw ApiException.field(HttpStatus.CONFLICT, "code", "Department code " + code + " already exists");
        if (departments.existsByNameIgnoreCase(req.name().trim())) throw ApiException.field(HttpStatus.CONFLICT, "name", "Department name already exists");
        Department d = new Department();
        d.setName(req.name().trim());
        d.setCode(code);
        departments.save(d);
        audit.log("DEPARTMENT_CREATED", "Department", d.getId(), d.getId(), code);
        return view(d);
    }

    @Transactional
    public DepartmentView updateDepartment(Long id, Requests.Department req) {
        access.requireGlobal(Perm.DEPARTMENT_MANAGE);
        Department d = findDept(id);
        String code = req.code().trim().toUpperCase(Locale.ROOT);
        if (!d.getCode().equalsIgnoreCase(code) && departments.existsByCodeIgnoreCase(code)) {
            throw ApiException.field(HttpStatus.CONFLICT, "code", "Department code " + code + " already exists");
        }
        if (!d.getName().equalsIgnoreCase(req.name().trim()) && departments.existsByNameIgnoreCase(req.name().trim())) {
            throw ApiException.field(HttpStatus.CONFLICT, "name", "Department name already exists");
        }
        d.setName(req.name().trim());
        d.setCode(code);
        audit.log("DEPARTMENT_UPDATED", "Department", d.getId(), d.getId(), code);
        return view(d);
    }

    @Transactional
    public void deleteDepartment(Long id) {
        access.requireGlobal(Perm.DEPARTMENT_MANAGE);
        Department d = findDept(id);
        boolean used = users.findAll().stream().anyMatch(u -> u.getDepartment() != null && u.getDepartment().getId().equals(id));
        if (used) throw ApiException.conflict("Department still has users; move or remove them first");
        departments.delete(d);
        departments.flush();
        audit.log("DEPARTMENT_DELETED", "Department", id, id, d.getCode());
    }

    /** Principal assigns the HOD. The user must have the HOD role and belong to that department. */
    @Transactional
    public DepartmentView assignHod(Long deptId, Long userId) {
        access.requireGlobal(Perm.HOD_ASSIGN);
        Department d = findDept(deptId);
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (!"HOD".equals(u.getRole().getName())) throw ApiException.badRequest(u.getName() + " does not have the HOD role");
        if (u.getDepartment() == null || !u.getDepartment().getId().equals(deptId)) {
            throw ApiException.badRequest(u.getName() + " does not belong to " + d.getCode());
        }
        if (!u.isActive()) throw ApiException.badRequest("Only active users can be assigned as HOD");
        departments.findByHodId(userId).filter(o -> !o.getId().equals(deptId))
                .ifPresent(o -> { throw ApiException.conflict(u.getName() + " is already HOD of " + o.getCode()); });
        d.setHod(u);
        audit.log("HOD_ASSIGNED", "Department", d.getId(), d.getId(), u.getEmail());
        notifications.notify(u, "HOD_ASSIGNED", "You are now HOD", "You have been assigned as HOD of " + d.getName());
        return view(d);
    }

    private DepartmentView view(Department d) {
        return new DepartmentView(d.getId(), d.getName(), d.getCode(),
                d.getHod() == null ? null : d.getHod().getId(), d.getHod() == null ? null : d.getHod().getName(),
                students.countByClassSectionDepartmentId(d.getId()),
                users.countByRoleNameAndDepartmentId("FACULTY", d.getId()) + users.countByRoleNameAndDepartmentId("HOD", d.getId()));
    }

    public Department findDept(Long id) {
        return departments.findById(id).orElseThrow(() -> ApiException.notFound("Department"));
    }

    // ---------------- Slots
    @Transactional(readOnly = true)
    public List<SlotView> slots() {
        return slots.findAllByOrderBySlotNoAsc().stream().map(SlotView::of).toList();
    }

    @Transactional
    public SlotView saveSlot(Long id, Requests.Slot req) {
        access.requireGlobal(Perm.SLOT_MANAGE);
        Slot s = id == null ? new Slot() : slots.findById(id).orElseThrow(() -> ApiException.notFound("Slot"));
        if ((id == null || s.getSlotNo() != req.slotNo()) && slots.existsBySlotNo(req.slotNo())) {
            throw ApiException.field(HttpStatus.CONFLICT, "slotNo", "Slot " + req.slotNo() + " already exists");
        }
        slots.findAll().stream()
                .filter(o -> !Objects.equals(o.getId(), id))
                .filter(o -> req.startTime().isBefore(o.getEndTime()) && req.endTime().isAfter(o.getStartTime()))
                .findFirst()
                .ifPresent(o -> { throw ApiException.field(HttpStatus.CONFLICT, "startTime", "Overlaps with slot " + o.getSlotNo()
                        + " (" + o.getStartTime() + "-" + o.getEndTime() + ")"); });
        s.setSlotNo(req.slotNo());
        s.setStartTime(req.startTime());
        s.setEndTime(req.endTime());
        slots.save(s);
        return SlotView.of(s);
    }

    @Transactional
    public void deleteSlot(Long id) {
        access.requireGlobal(Perm.SLOT_MANAGE);
        slots.delete(slots.findById(id).orElseThrow(() -> ApiException.notFound("Slot")));
        slots.flush();
    }
}
