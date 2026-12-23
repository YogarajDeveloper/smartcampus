package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.ImportResult;
import com.smartcampus.backend.dto.Views.RoleView;
import com.smartcampus.backend.dto.Views.RowError;
import com.smartcampus.backend.dto.Views.StudentView;
import com.smartcampus.backend.dto.Views.UserView;
import com.smartcampus.backend.model.ClassSection;
import com.smartcampus.backend.model.Department;
import com.smartcampus.backend.model.Enums.RoleScope;
import com.smartcampus.backend.model.Role;
import com.smartcampus.backend.model.Staff;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.model.UserStatus;
import com.smartcampus.backend.repo.ClassSectionRepository;
import com.smartcampus.backend.repo.DepartmentRepository;
import com.smartcampus.backend.repo.FacultySubjectRepository;
import com.smartcampus.backend.repo.RefreshTokenRepository;
import com.smartcampus.backend.repo.RoleRepository;
import com.smartcampus.backend.repo.StaffRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.security.AuthUser;
import com.smartcampus.backend.security.JwtService;
import com.smartcampus.backend.security.Perm;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * User management. Who may create whom is decided by the permission user.create:ROLE
 * (data in role_permissions) plus department scope - never by comparing role names.
 */
@Service
public class UserService {
    public static final String SUPER_ADMIN = "SUPER_ADMIN";
    public static final String STUDENT = "STUDENT";
    public static final String PARENT = "PARENT";
    private static final Set<String> DEPARTMENT_STAFF = Set.of("HOD", "FACULTY");
    private static final int MAX_IMPORT_ROWS = 2000;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final RoleRepository roles;
    private final DepartmentRepository departments;
    private final ClassSectionRepository classes;
    private final StudentRepository students;
    private final StaffRepository staff;
    private final FacultySubjectRepository facultySubjects;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final AccessService access;
    private final AuditService audit;
    private final MailService mail;
    private final Validator validator;
    private final Clock clock;
    private final String frontendUrl;
    private final long inviteHours;

    public UserService(UserRepository users, RoleRepository roles, DepartmentRepository departments,
                       ClassSectionRepository classes, StudentRepository students, StaffRepository staff,
                       FacultySubjectRepository facultySubjects, RefreshTokenRepository refreshTokens,
                       PasswordEncoder encoder, AccessService access, AuditService audit, MailService mail,
                       Validator validator, Clock clock,
                       @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl,
                       @Value("${app.invite.expiry-hours:24}") long inviteHours) {
        this.users = users;
        this.roles = roles;
        this.departments = departments;
        this.classes = classes;
        this.students = students;
        this.staff = staff;
        this.facultySubjects = facultySubjects;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.access = access;
        this.audit = audit;
        this.mail = mail;
        this.validator = validator;
        this.clock = clock;
        this.frontendUrl = frontendUrl.replaceAll("/$", "");
        this.inviteHours = inviteHours;
    }

    // ------------------------------------------------------------------ create

    @Transactional
    public UserView create(Requests.CreateUser req) {
        Plan plan = plan(req, null);
        if (!plan.errors.isEmpty()) {
            Map.Entry<String, String> first = plan.errors.entrySet().iterator().next();
            throw ApiException.field(plan.conflicts.contains(first.getKey()) ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST,
                    first.getKey(), first.getValue());
        }
        return persist(plan);
    }

    /** Roles the caller may create (for the "Add user" form). */
    @Transactional(readOnly = true)
    public List<RoleView> creatableRoles() {
        AuthUser u = AuthContext.current();
        return roles.findAll().stream()
                .filter(r -> u.has(Perm.createUser(r.getName())))
                .sorted(Comparator.comparing(Role::getId))
                .map(r -> new RoleView(r.getId(), r.getName(), r.getDisplayName(), r.getScope().name(), List.of(), 0, false))
                .toList();
    }

    /** Validated, resolved creation request. Errors are keyed by field. */
    private static final class Plan {
        Requests.CreateUser req;
        Role role;
        Department dept;
        ClassSection classSection;
        Student linkedStudent;
        final Map<String, String> errors = new java.util.LinkedHashMap<>();
        /** Fields whose error is a uniqueness conflict (HTTP 409) rather than invalid input (400). */
        final Set<String> conflicts = new HashSet<>();

        void conflict(String field, String msg) {
            errors.put(field, msg);
            conflicts.add(field);
        }
    }

    /**
     * Resolve and validate everything without writing. {@code batch} tracks values already
     * used earlier in the same CSV so duplicates inside the file are reported too.
     */
    private Plan plan(Requests.CreateUser req, Map<String, Set<String>> batch) {
        Plan p = new Plan();
        p.req = req;
        AuthUser actor = AuthContext.current();
        p.role = roles.findByName(req.role().trim().toUpperCase(Locale.ROOT)).orElse(null);
        if (p.role == null) {
            p.errors.put("role", "Unknown role: " + req.role());
            return p;
        }
        String roleName = p.role.getName();
        if (SUPER_ADMIN.equals(roleName)) {
            throw ApiException.forbidden("Super Admin accounts are created by the system only");
        }

        // Resolve department from the profile, so clients cannot put a student into another department.
        if (STUDENT.equals(roleName)) {
            required(p, "rollNo", req.rollNo(), "Roll number is required for students");
            required(p, "regNo", req.regNo(), "Register number is required for students");
            if (req.admissionYear() == null) p.errors.put("admissionYear", "Admission year is required for students");
            else if (req.admissionYear() > LocalDate.now(clock).getYear() + 1) p.errors.put("admissionYear", "Admission year cannot be in the future");
            if (req.classId() == null) p.errors.put("classId", "Class is required for students");
            else p.classSection = classes.findById(req.classId()).orElse(null);
            if (req.classId() != null && p.classSection == null) p.errors.put("classId", "Class not found");
            if (p.classSection != null) p.dept = p.classSection.getDepartment();
        } else if (PARENT.equals(roleName)) {
            if (req.studentId() == null) p.errors.put("studentId", "Parent must be linked to a student");
            else {
                p.linkedStudent = students.findById(req.studentId()).orElse(null);
                if (p.linkedStudent == null) p.errors.put("studentId", "Student not found");
                else {
                    p.dept = p.linkedStudent.getClassSection().getDepartment();
                    if (p.linkedStudent.getParent() != null) p.conflict("studentId", "This student already has a linked parent");
                }
            }
        } else if (p.role.getScope() != RoleScope.GLOBAL) {
            if (req.departmentId() == null) p.errors.put("departmentId", "Department is required for " + p.role.getDisplayName());
            else {
                p.dept = departments.findById(req.departmentId()).orElse(null);
                if (p.dept == null) p.errors.put("departmentId", "Department not found");
            }
            if (DEPARTMENT_STAFF.contains(roleName)) {
                required(p, "employeeId", req.employeeId(), "Employee ID is required for " + p.role.getDisplayName());
            }
        }

        // Authorisation: needs user.create:<ROLE> within the target department.
        String perm = Perm.createUser(roleName);
        if (!actor.has(perm)) {
            throw ApiException.forbidden("You are not allowed to create " + p.role.getDisplayName() + " accounts");
        }
        if (p.errors.isEmpty() && !access.can(actor, perm, p.dept == null ? null : p.dept.getId())) {
            throw ApiException.forbidden(p.dept == null
                    ? "Only college-level administrators can create " + p.role.getDisplayName() + " accounts"
                    : "You can only create users in your own department");
        }

        // Uniqueness (DB + earlier rows of the same import).
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email) || seen(batch, "email", email)) {
            p.conflict("email", "Email is already registered");
        }
        if (STUDENT.equals(roleName) && blankToNull(req.regNo()) != null) {
            String reg = req.regNo().trim().toUpperCase(Locale.ROOT);
            if (students.existsByRegNoIgnoreCase(reg) || seen(batch, "regNo", reg)) p.conflict("regNo", "Register number already exists");
        }
        if (STUDENT.equals(roleName) && p.classSection != null && blankToNull(req.rollNo()) != null) {
            String roll = req.rollNo().trim().toUpperCase(Locale.ROOT);
            if (students.existsByClassSectionIdAndRollNoIgnoreCase(p.classSection.getId(), roll)
                    || seen(batch, "rollNo:" + p.classSection.getId(), roll)) {
                p.conflict("rollNo", "Roll number already exists in " + p.classSection.getCode());
            }
        }
        if (blankToNull(req.employeeId()) != null) {
            String emp = req.employeeId().trim().toUpperCase(Locale.ROOT);
            if (staff.existsByEmployeeIdIgnoreCase(emp) || seen(batch, "employeeId", emp)) p.conflict("employeeId", "Employee ID already exists");
        }
        return p;
    }

    private UserView persist(Plan p) {
        Requests.CreateUser req = p.req;
        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(req.email().trim().toLowerCase(Locale.ROOT));
        u.setPhone(blankToNull(req.phone()));
        u.setRole(p.role);
        u.setDepartment(p.dept);
        String activationLink = null;
        if (blankToNull(req.password()) != null) {
            u.setPasswordHash(encoder.encode(req.password()));
            u.setStatus(UserStatus.ACTIVE);
        } else {
            activationLink = newInvite(u);
        }
        users.save(u);

        Staff st = null;
        Student stu = null;
        if (STUDENT.equals(p.role.getName())) {
            stu = new Student();
            stu.setUser(u);
            stu.setRollNo(req.rollNo().trim().toUpperCase(Locale.ROOT));
            stu.setRegNo(req.regNo().trim().toUpperCase(Locale.ROOT));
            stu.setClassSection(p.classSection);
            stu.setAdmissionYear(req.admissionYear());
            students.save(stu);
        } else if (PARENT.equals(p.role.getName())) {
            p.linkedStudent.setParent(u);
        } else if (blankToNull(req.employeeId()) != null || blankToNull(req.designation()) != null) {
            st = new Staff();
            st.setUser(u);
            st.setEmployeeId(blankToNull(req.employeeId()) == null ? "EMP-" + u.getId() : req.employeeId().trim().toUpperCase(Locale.ROOT));
            st.setDesignation(blankToNull(req.designation()));
            st.setDepartment(p.dept);
            st.setJoiningDate(req.joiningDate());
            staff.save(st);
        }
        if (activationLink != null) {
            mail.send(u.getEmail(), "Activate your SmartCampus account",
                    "Hello " + u.getName() + ",\n\nAn account (" + p.role.getDisplayName() + ") was created for you.\n"
                            + "Set your password here (valid " + inviteHours + "h):\n" + activationLink);
        }
        audit.log("USER_CREATED", "User", u.getId(), p.dept == null ? null : p.dept.getId(),
                p.role.getName() + " " + u.getEmail());
        return UserView.of(u, st, stu, activationLink);
    }

    private String newInvite(User u) {
        String token = JwtService.randomToken();
        u.setInviteTokenHash(JwtService.sha256(token));
        u.setInviteExpiresAt(clock.instant().plus(Duration.ofHours(inviteHours)));
        u.setStatus(UserStatus.PENDING_ACTIVATION);
        return frontendUrl + "/activate?token=" + token;
    }

    // ------------------------------------------------------------------ read

    @Transactional(readOnly = true)
    public List<UserView> list(String role, Long departmentId, String q, String status) {
        AuthUser u = access.require(Perm.USER_VIEW);
        Long scopeDept = access.departmentFilter(u);
        if (!u.isGlobal() && scopeDept == null) return List.of();
        String query = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        return users.findAll().stream()
                .filter(x -> scopeDept == null || (x.getDepartment() != null && scopeDept.equals(x.getDepartment().getId())))
                .filter(x -> departmentId == null || (x.getDepartment() != null && departmentId.equals(x.getDepartment().getId())))
                .filter(x -> role == null || role.isBlank() || x.getRole().getName().equalsIgnoreCase(role))
                .filter(x -> status == null || status.isBlank() || x.getStatus().name().equalsIgnoreCase(status))
                .filter(x -> query.isEmpty() || x.getName().toLowerCase(Locale.ROOT).contains(query)
                        || x.getEmail().contains(query))
                .sorted(Comparator.comparing(User::getId))
                .map(this::view)
                .toList();
    }

    @Transactional(readOnly = true)
    public UserView get(Long id) {
        User target = find(id);
        access.require(Perm.USER_VIEW, deptOf(target));
        return view(target);
    }

    /** Students of a class/department. Faculty may list the classes they teach. */
    @Transactional(readOnly = true)
    public List<StudentView> listStudents(Long classId, Long departmentId) {
        AuthUser u = AuthContext.current();
        List<Student> list;
        if (classId != null) {
            ClassSection c = classes.findById(classId).orElseThrow(() -> ApiException.notFound("Class"));
            boolean teaches = facultySubjects.existsByFacultyIdAndClassSectionId(u.id(), classId);
            if (!teaches) access.require(Perm.USER_VIEW, c.getDepartment().getId());
            list = students.findByClassSectionIdOrderByRollNoAsc(classId);
        } else {
            Long dept = departmentId != null ? departmentId : u.departmentId();
            access.require(Perm.USER_VIEW, dept);
            list = dept == null ? students.findAll() : students.findByClassSectionDepartmentId(dept);
        }
        return list.stream().sorted(Comparator.comparing((Student s) -> s.getClassSection().getId()).thenComparing(Student::getRollNo))
                .map(StudentView::of).toList();
    }

    // ------------------------------------------------------------------ update

    @Transactional
    public UserView update(Long id, Requests.UpdateUser req) {
        User target = find(id);
        guardTarget(target, Perm.USER_UPDATE);
        target.setName(req.name().trim());
        target.setPhone(blankToNull(req.phone()));
        staff.findByUserId(id).ifPresent(s -> s.setDesignation(blankToNull(req.designation())));
        audit.log("USER_UPDATED", "User", id, deptOf(target), target.getEmail());
        return view(target);
    }

    @Transactional
    public UserView setStatus(Long id, boolean active) {
        User target = find(id);
        AuthUser actor = guardTarget(target, Perm.USER_UPDATE);
        if (target.getId().equals(actor.id())) throw ApiException.badRequest("You cannot change your own account status");
        if (active) {
            if (target.getStatus() == UserStatus.PENDING_ACTIVATION) {
                throw ApiException.badRequest("User has not activated the account yet; resend the activation link instead");
            }
            target.setStatus(UserStatus.ACTIVE);
        } else {
            target.setStatus(UserStatus.INACTIVE);
            refreshTokens.revokeAllForUser(target.getId());
        }
        audit.log(active ? "USER_ACTIVATED" : "USER_DEACTIVATED", "User", id, deptOf(target), target.getEmail());
        return view(target);
    }

    @Transactional
    public Map<String, String> resetPassword(Long id, Requests.ResetPassword req) {
        User target = find(id);
        guardTarget(target, Perm.USER_RESET_PASSWORD);
        String pwd = blankToNull(req == null ? null : req.newPassword());
        boolean generated = pwd == null;
        if (generated) pwd = temporaryPassword();
        target.setPasswordHash(encoder.encode(pwd));
        if (target.getStatus() == UserStatus.PENDING_ACTIVATION) {
            target.setStatus(UserStatus.ACTIVE);
            target.setInviteTokenHash(null);
        }
        refreshTokens.revokeAllForUser(target.getId());
        audit.log("PASSWORD_RESET", "User", id, deptOf(target), target.getEmail());
        return generated ? Map.of("temporaryPassword", pwd) : Map.of("message", "Password updated");
    }

    @Transactional
    public UserView resendInvite(Long id) {
        User target = find(id);
        guardTarget(target, Perm.USER_UPDATE);
        if (target.getStatus() != UserStatus.PENDING_ACTIVATION) throw ApiException.badRequest("User is already activated");
        String link = newInvite(target);
        mail.send(target.getEmail(), "Activate your SmartCampus account", "Set your password here:\n" + link);
        audit.log("INVITE_RESENT", "User", id, deptOf(target), target.getEmail());
        UserView v = view(target);
        return new UserView(v.id(), v.name(), v.email(), v.phone(), v.role(), v.roleDisplayName(), v.departmentId(),
                v.departmentCode(), v.status(), v.createdAt(), v.employeeId(), v.designation(), v.joiningDate(),
                v.studentId(), v.rollNo(), v.regNo(), v.classId(), v.classCode(), v.admissionYear(), link);
    }

    /** Target must be in the actor's scope; Super Admin accounts are untouchable by others. */
    private AuthUser guardTarget(User target, String perm) {
        AuthUser actor = access.require(perm, deptOf(target));
        if (SUPER_ADMIN.equals(target.getRole().getName()) && !target.getId().equals(actor.id())) {
            throw ApiException.forbidden("Super Admin accounts cannot be modified by other users");
        }
        return actor;
    }

    // ------------------------------------------------------------------ CSV import

    /**
     * Bulk import. STUDENT: columns name,email,roll_no,reg_no,admission_year[,phone,password] for one class.
     * FACULTY: name,email,employee_id[,designation,phone,joining_date,password] for one department.
     * All-or-nothing: any invalid row rejects the whole file with per-row errors.
     */
    @Transactional
    public ImportResult importCsv(String roleName, Long classId, Long departmentId, InputStream in) {
        String role = roleName == null ? "" : roleName.trim().toUpperCase(Locale.ROOT);
        if (!role.equals(STUDENT) && !role.equals("FACULTY")) {
            throw ApiException.badRequest("CSV import supports role STUDENT or FACULTY");
        }
        Long deptForScope;
        if (role.equals(STUDENT)) {
            if (classId == null) throw ApiException.badRequest("classId is required when importing students");
            deptForScope = classes.findById(classId).orElseThrow(() -> ApiException.notFound("Class")).getDepartment().getId();
        } else {
            deptForScope = departmentId != null ? departmentId : AuthContext.current().departmentId();
            if (deptForScope == null) throw ApiException.badRequest("departmentId is required when importing faculty");
        }
        access.require(Perm.USER_IMPORT, deptForScope);

        List<Map<String, String>> rows = parseCsv(in);
        if (rows.isEmpty()) throw ApiException.badRequest("CSV file has no data rows");
        if (rows.size() > MAX_IMPORT_ROWS) throw ApiException.badRequest("At most " + MAX_IMPORT_ROWS + " rows per file");
        List<String> requiredCols = role.equals(STUDENT)
                ? List.of("name", "email", "roll_no", "reg_no", "admission_year")
                : List.of("name", "email", "employee_id");
        List<String> missing = requiredCols.stream().filter(c -> !rows.getFirst().containsKey(c)).toList();
        if (!missing.isEmpty()) throw ApiException.badRequest("CSV is missing required column(s): " + String.join(", ", missing));

        Map<String, Set<String>> batch = new HashMap<>();
        List<Plan> plans = new ArrayList<>();
        List<RowError> rowErrors = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            Map<String, String> r = rows.get(i);
            int line = i + 2; // header is line 1
            List<String> errs = new ArrayList<>();
            Integer admissionYear = null;
            LocalDate joining = null;
            try {
                if (role.equals(STUDENT) && !r.getOrDefault("admission_year", "").isBlank()) admissionYear = Integer.parseInt(r.get("admission_year").trim());
            } catch (NumberFormatException e) {
                errs.add("admission_year: must be a number");
            }
            try {
                if (!r.getOrDefault("joining_date", "").isBlank()) joining = LocalDate.parse(r.get("joining_date").trim());
            } catch (DateTimeParseException e) {
                errs.add("joining_date: must be YYYY-MM-DD");
            }
            Requests.CreateUser req = new Requests.CreateUser(r.getOrDefault("name", ""), r.getOrDefault("email", ""),
                    r.get("phone"), r.get("password"), role, role.equals(STUDENT) ? null : deptForScope,
                    r.get("employee_id"), r.get("designation"), joining, r.get("roll_no"), r.get("reg_no"),
                    role.equals(STUDENT) ? classId : null, admissionYear, null);
            for (ConstraintViolation<Requests.CreateUser> v : validator.validate(req)) {
                errs.add(v.getPropertyPath() + ": " + v.getMessage());
            }
            if (errs.isEmpty()) {
                Plan p = plan(req, batch);
                p.errors.forEach((k, v) -> errs.add(k + ": " + v));
                if (errs.isEmpty()) plans.add(p);
            }
            if (!errs.isEmpty()) rowErrors.add(new RowError(line, errs));
        }
        if (!rowErrors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    rowErrors.size() + " of " + rows.size() + " row(s) are invalid; nothing was imported", rowErrors);
        }
        List<UserView> created = plans.stream().map(this::persist).toList();
        audit.log("USERS_IMPORTED", "User", null, deptForScope, created.size() + " " + role + " account(s)");
        return new ImportResult(created.size(), created);
    }

    static List<Map<String, String>> parseCsv(InputStream in) {
        List<Map<String, String>> out = new ArrayList<>();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String headerLine = br.readLine();
            if (headerLine == null) return out;
            if (headerLine.startsWith("\uFEFF")) headerLine = headerLine.substring(1);
            List<String> headers = splitCsvLine(headerLine).stream()
                    .map(h -> h.trim().toLowerCase(Locale.ROOT).replace(' ', '_')).toList();
            String line;
            while ((line = br.readLine()) != null) {
                if (line.isBlank()) continue;
                List<String> cells = splitCsvLine(line);
                Map<String, String> row = new HashMap<>();
                for (int i = 0; i < headers.size(); i++) row.put(headers.get(i), i < cells.size() ? cells.get(i).trim() : "");
                out.add(row);
            }
        } catch (IOException e) {
            throw ApiException.badRequest("Could not read CSV file");
        }
        return out;
    }

    /** RFC-4180-ish: commas inside double quotes, "" as an escaped quote. */
    static List<String> splitCsvLine(String line) {
        List<String> cells = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (quoted) {
                if (c == '"' && i + 1 < line.length() && line.charAt(i + 1) == '"') { cur.append('"'); i++; }
                else if (c == '"') quoted = false;
                else cur.append(c);
            } else if (c == '"') quoted = true;
            else if (c == ',') { cells.add(cur.toString()); cur.setLength(0); }
            else cur.append(c);
        }
        cells.add(cur.toString());
        return cells;
    }

    // ------------------------------------------------------------------ helpers

    private UserView view(User u) {
        return UserView.of(u, staff.findByUserId(u.getId()).orElse(null), students.findByUserId(u.getId()).orElse(null), null);
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }

    private static Long deptOf(User u) {
        return u.getDepartment() == null ? null : u.getDepartment().getId();
    }

    private static boolean seen(Map<String, Set<String>> batch, String key, String value) {
        if (batch == null) return false;
        return !batch.computeIfAbsent(key, k -> new HashSet<>()).add(value);
    }

    private static void required(Plan p, String field, String value, String msg) {
        if (blankToNull(value) == null) p.errors.put(field, msg);
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String temporaryPassword() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
        // Always satisfies the policy: upper + lower + digit, 12 chars.
        StringBuilder sb = new StringBuilder("Tp");
        for (int i = 0; i < 8; i++) sb.append(chars.charAt(RANDOM.nextInt(chars.length())));
        return sb.append("7a").toString();
    }
}
