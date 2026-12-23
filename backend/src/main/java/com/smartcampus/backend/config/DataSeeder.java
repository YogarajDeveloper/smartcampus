package com.smartcampus.backend.config;

import static com.smartcampus.backend.security.Perm.*;

import com.smartcampus.backend.model.Enums.RoleScope;
import com.smartcampus.backend.model.Permission;
import com.smartcampus.backend.model.Role;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.model.UserStatus;
import com.smartcampus.backend.repo.PermissionRepository;
import com.smartcampus.backend.repo.RoleRepository;
import com.smartcampus.backend.repo.UserRepository;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the permission catalogue, the system roles with their default permissions,
 * and the Super Admin account. Existing role permissions are never overwritten,
 * so changes made in Role Management survive restarts. Super Admin always gets every permission.
 */
@Component
@Order(1)
public class DataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final PermissionRepository permissions;
    private final RoleRepository roles;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String adminEmail;
    private final String adminPassword;

    public DataSeeder(PermissionRepository permissions, RoleRepository roles, UserRepository users, PasswordEncoder encoder,
                      @Value("${app.seed.super-admin-email:superadmin@smartcampus.edu.in}") String adminEmail,
                      @Value("${app.seed.super-admin-password:Admin@123}") String adminPassword) {
        this.permissions = permissions;
        this.roles = roles;
        this.users = users;
        this.encoder = encoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    record RoleDef(String displayName, RoleScope scope, List<String> perms) {}

    static Map<String, RoleDef> defaults() {
        Map<String, RoleDef> m = new LinkedHashMap<>();
        m.put("SUPER_ADMIN", new RoleDef("Super Admin", RoleScope.GLOBAL, List.of()));
        m.put("PRINCIPAL", new RoleDef("Principal", RoleScope.GLOBAL, List.of(
                DEPARTMENT_VIEW, HOD_ASSIGN, USER_VIEW, createUser("HOD"), TIMETABLE_VIEW, TIMETABLE_APPROVE,
                ATTENDANCE_VIEW_REPORT, DASHBOARD_COLLEGE, AUDIT_VIEW, ROLE_VIEW, LEAVE_APPROVE)));
        m.put("ADMIN", new RoleDef("Admin Staff", RoleScope.GLOBAL, List.of(
                DEPARTMENT_VIEW, USER_VIEW, USER_UPDATE, USER_IMPORT, USER_RESET_PASSWORD,
                createUser("HOD"), createUser("FACULTY"), createUser("STUDENT"), createUser("PARENT"),
                CLASS_MANAGE, SUBJECT_MANAGE, SLOT_MANAGE, FACULTY_SUBJECT_MANAGE, TIMETABLE_VIEW,
                ATTENDANCE_VIEW_REPORT, DASHBOARD_COLLEGE, ROLE_VIEW, AUDIT_VIEW)));
        m.put("HOD", new RoleDef("Head of Department", RoleScope.DEPARTMENT, List.of(
                DEPARTMENT_VIEW, USER_VIEW, USER_UPDATE, USER_IMPORT, USER_RESET_PASSWORD,
                createUser("FACULTY"), createUser("STUDENT"), createUser("PARENT"),
                CLASS_MANAGE, SUBJECT_MANAGE, FACULTY_SUBJECT_MANAGE,
                TIMETABLE_VIEW, TIMETABLE_EDIT, TIMETABLE_SUBMIT, TIMETABLE_VIEW_OWN, SUBSTITUTION_MANAGE,
                ATTENDANCE_MARK, ATTENDANCE_EDIT_LOCKED, ATTENDANCE_VIEW_REPORT, LEAVE_APPROVE,
                DASHBOARD_DEPARTMENT, AUDIT_VIEW)));
        m.put("FACULTY", new RoleDef("Faculty", RoleScope.SELF, List.of(
                TIMETABLE_VIEW_OWN, ATTENDANCE_MARK, ATTENDANCE_VIEW_REPORT, LEAVE_APPROVE)));
        m.put("STUDENT", new RoleDef("Student", RoleScope.SELF, List.of(
                TIMETABLE_VIEW_OWN, ATTENDANCE_VIEW_OWN, LEAVE_APPLY)));
        m.put("PARENT", new RoleDef("Parent", RoleScope.SELF, List.of(
                TIMETABLE_VIEW_OWN, ATTENDANCE_VIEW_OWN)));
        return m;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Map<String, Permission> byCode = permissions.findAll().stream().collect(Collectors.toMap(Permission::getCode, p -> p));
        catalogue().forEach((code, desc) -> {
            Permission p = byCode.get(code);
            if (p == null) byCode.put(code, permissions.save(new Permission(code, desc)));
            else p.setDescription(desc);
        });

        defaults().forEach((name, def) -> {
            Role role = roles.findByName(name).orElse(null);
            if (role == null) {
                role = new Role();
                role.setName(name);
                role.setDisplayName(def.displayName());
                role.setScope(def.scope());
                role.setPermissions(def.perms().stream().map(byCode::get).collect(Collectors.toCollection(HashSet::new)));
                roles.save(role);
                log.info("Seeded role {}", name);
            }
            if ("SUPER_ADMIN".equals(name)) role.setPermissions(new HashSet<>(byCode.values()));
        });

        if (users.findByEmailIgnoreCase(adminEmail).isEmpty()) {
            User u = new User();
            u.setName("Super Admin");
            u.setEmail(adminEmail.toLowerCase());
            u.setPasswordHash(encoder.encode(adminPassword));
            u.setRole(roles.findByName("SUPER_ADMIN").orElseThrow());
            u.setStatus(UserStatus.ACTIVE);
            users.save(u);
            log.info("Seeded Super Admin account {} (change the password after first login)", adminEmail);
        }
    }
}
