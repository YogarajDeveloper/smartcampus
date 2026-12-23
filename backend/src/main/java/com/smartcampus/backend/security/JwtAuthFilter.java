package com.smartcampus.backend.security;

import com.smartcampus.backend.common.GlobalExceptionHandler;
import com.smartcampus.backend.model.Permission;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.repo.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

/**
 * Authenticates every /api request except the public auth endpoints.
 * The user is re-loaded from the DB each request so that deactivation and
 * permission changes take effect immediately (not only after the token expires).
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private static final List<String> PUBLIC = List.of(
            "/api/auth/login", "/api/auth/refresh", "/api/auth/logout", "/api/auth/invite/");

    private final JwtService jwtService;
    private final UserRepository users;
    private final TransactionTemplate tx;
    private final JsonMapper json = JsonMapper.builder().build();

    public JwtAuthFilter(JwtService jwtService, UserRepository users, TransactionTemplate tx) {
        this.jwtService = jwtService;
        this.users = users;
        this.tx = tx;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        if (!path.startsWith("/api/")) return true;
        if (HttpMethod.OPTIONS.matches(request.getMethod())) return true;
        return PUBLIC.stream().anyMatch(path::startsWith);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String token = extractToken(req);
        if (token == null) {
            reject(res, "Authentication required");
            return;
        }
        Optional<AuthUser> user = jwtService.verifyAccessToken(token).flatMap(this::load);
        if (user.isEmpty()) {
            reject(res, "Invalid or expired token");
            return;
        }
        try {
            AuthContext.set(user.get());
            chain.doFilter(req, res);
        } finally {
            AuthContext.clear();
        }
    }

    private String extractToken(HttpServletRequest req) {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) return header.substring(7);
        // EventSource cannot send headers, so the SSE stream accepts ?access_token=
        if (req.getRequestURI().startsWith("/api/realtime/")) return req.getParameter("access_token");
        return null;
    }

    private Optional<AuthUser> load(Long userId) {
        return tx.execute(s -> users.findById(userId).filter(User::isActive).map(JwtAuthFilter::toAuthUser));
    }

    public static AuthUser toAuthUser(User u) {
        Set<String> perms = u.getRole().getPermissions().stream().map(Permission::getCode).collect(Collectors.toUnmodifiableSet());
        return new AuthUser(u.getId(), u.getName(), u.getEmail(), u.getRole().getName(), u.getRole().getScope(),
                u.getDepartment() == null ? null : u.getDepartment().getId(), perms);
    }

    private void reject(HttpServletResponse res, String message) throws IOException {
        res.setStatus(HttpStatus.UNAUTHORIZED.value());
        res.setContentType("application/json");
        res.getWriter().write(json.writeValueAsString(GlobalExceptionHandler.body(HttpStatus.UNAUTHORIZED, message, null, null)));
    }
}
