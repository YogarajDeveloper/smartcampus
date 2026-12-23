package com.smartcampus.backend.security;

import com.smartcampus.backend.model.Enums.RoleScope;
import java.util.Set;

/** The authenticated caller, resolved from the access token on every request. */
public record AuthUser(Long id, String name, String email, String role, RoleScope scope,
                       Long departmentId, Set<String> permissions) {
    public boolean has(String perm) {
        return permissions.contains(perm);
    }

    public boolean isGlobal() {
        return scope == RoleScope.GLOBAL;
    }
}
