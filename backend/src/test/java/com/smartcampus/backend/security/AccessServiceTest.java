package com.smartcampus.backend.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.smartcampus.backend.model.Enums.RoleScope;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Unit tests for the single RBAC decision point can(user, permission, departmentId). */
class AccessServiceTest {
    private final AccessService access = new AccessService();

    private static AuthUser user(RoleScope scope, Long dept, String... perms) {
        return new AuthUser(1L, "u", "u@x", "R", scope, dept, Set.of(perms));
    }

    @Test
    void permissionIsAlwaysRequired() {
        assertThat(access.can(user(RoleScope.GLOBAL, null), "timetable.edit", 1L)).isFalse();
        assertThat(access.can(null, "timetable.edit", 1L)).isFalse();
    }

    @Test
    void globalRolesActAnywhereIncludingCollegeLevel() {
        AuthUser principal = user(RoleScope.GLOBAL, null, "timetable.approve");
        assertThat(access.can(principal, "timetable.approve", 7L)).isTrue();
        assertThat(access.can(principal, "timetable.approve", null)).isTrue();
    }

    @Test
    void departmentRolesOnlyInOwnDepartment() {
        AuthUser hod = user(RoleScope.DEPARTMENT, 2L, "timetable.edit");
        assertThat(access.can(hod, "timetable.edit", 2L)).isTrue();
        assertThat(access.can(hod, "timetable.edit", 3L)).isFalse();
        assertThat(access.can(hod, "timetable.edit", null)).isFalse(); // college-level resource
    }

    @Test
    void selfRolesNeverPassDepartmentScope() {
        AuthUser faculty = user(RoleScope.SELF, 2L, "attendance.mark");
        assertThat(access.can(faculty, "attendance.mark", 2L)).isFalse();
    }
}
