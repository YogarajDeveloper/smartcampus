package com.smartcampus.backend.security;

import com.smartcampus.backend.common.ApiException;

/** Request-scoped holder for the current user (set by {@link JwtAuthFilter}). */
public final class AuthContext {
    private static final ThreadLocal<AuthUser> CURRENT = new ThreadLocal<>();

    private AuthContext() {}

    public static void set(AuthUser user) { CURRENT.set(user); }
    public static void clear() { CURRENT.remove(); }
    public static AuthUser currentOrNull() { return CURRENT.get(); }

    public static AuthUser current() {
        AuthUser u = CURRENT.get();
        if (u == null) throw ApiException.unauthorized("Authentication required");
        return u;
    }
}
