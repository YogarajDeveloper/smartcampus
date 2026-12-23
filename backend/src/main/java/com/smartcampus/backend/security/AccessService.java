package com.smartcampus.backend.security;

import com.smartcampus.backend.common.ApiException;
import java.util.Objects;
import org.springframework.stereotype.Service;

/**
 * The single RBAC decision point: can(user, permission, departmentId).
 * <ul>
 *   <li>The user's role must hold the permission.</li>
 *   <li>GLOBAL roles (Super Admin, Principal, Admin) may act on any department.</li>
 *   <li>DEPARTMENT roles (HOD) only on their own department; never on college-level (null) resources.</li>
 *   <li>SELF roles (Faculty, Student, Parent) only through explicit ownership checks.</li>
 * </ul>
 * Ownership rules (faculty marks only their own periods, students see only themselves)
 * are layered on top in the services.
 */
@Service
public class AccessService {

    public boolean can(AuthUser user, String permission, Long departmentId) {
        if (user == null || !user.has(permission)) return false;
        return switch (user.scope()) {
            case GLOBAL -> true;
            // departmentId == null means a college-level resource: only GLOBAL roles may touch it
            case DEPARTMENT -> departmentId != null && Objects.equals(user.departmentId(), departmentId);
            // SELF roles never act on a department as a whole; services apply ownership rules instead
            case SELF -> false;
        };
    }

    /** Permission held, regardless of scope (use before an ownership check). */
    public boolean has(String permission) {
        return AuthContext.current().has(permission);
    }

    public boolean can(String permission, Long departmentId) {
        return can(AuthContext.current(), permission, departmentId);
    }

    public AuthUser require(String permission, Long departmentId) {
        AuthUser u = AuthContext.current();
        if (!u.has(permission)) {
            throw ApiException.forbidden("You do not have permission: " + permission);
        }
        if (!can(u, permission, departmentId)) {
            throw ApiException.forbidden(departmentId == null
                    ? "'" + permission + "' is a college-level action"
                    : "You can only perform '" + permission + "' within your own department");
        }
        return u;
    }

    /** Permission check without department scope (caller applies its own ownership rule). */
    public AuthUser require(String permission) {
        AuthUser u = AuthContext.current();
        if (!u.has(permission)) throw ApiException.forbidden("You do not have permission: " + permission);
        return u;
    }

    /** Permission + college-level scope (GLOBAL roles only). */
    public AuthUser requireGlobal(String permission) {
        return require(permission, null);
    }

    /** For list endpoints: null = no restriction, otherwise the department the caller is limited to. */
    public Long departmentFilter(AuthUser u) {
        return u.isGlobal() ? null : u.departmentId();
    }
}
