package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.LoginResponse;
import com.smartcampus.backend.dto.Views.Me;
import com.smartcampus.backend.dto.Views.Ref;
import com.smartcampus.backend.model.Permission;
import com.smartcampus.backend.model.RefreshToken;
import com.smartcampus.backend.model.Student;
import com.smartcampus.backend.model.User;
import com.smartcampus.backend.model.UserStatus;
import com.smartcampus.backend.repo.RefreshTokenRepository;
import com.smartcampus.backend.repo.StudentRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.JwtService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Login, refresh-token rotation, logout, invite activation and password change. */
@Service
public class AuthService {
    private final UserRepository users;
    private final StudentRepository students;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditService audit;
    private final Clock clock;
    private final Duration refreshTtl;

    public AuthService(UserRepository users, StudentRepository students, RefreshTokenRepository refreshTokens,
                       PasswordEncoder encoder, JwtService jwt, AuditService audit, Clock clock,
                       @Value("${app.jwt.refresh-days:7}") long refreshDays) {
        this.users = users;
        this.students = students;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.audit = audit;
        this.clock = clock;
        this.refreshTtl = Duration.ofDays(refreshDays);
    }

    @Transactional
    public LoginResponse login(Requests.Login req) {
        User u = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (u != null && u.getStatus() == UserStatus.PENDING_ACTIVATION && u.getPasswordHash() == null) {
            throw ApiException.forbidden("Account not activated yet. Use the activation link sent to your email.");
        }
        // Same message for unknown email and wrong password: do not leak which accounts exist.
        if (u == null || u.getPasswordHash() == null || !encoder.matches(req.password(), u.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        if (u.getStatus() == UserStatus.PENDING_ACTIVATION) {
            throw ApiException.forbidden("Account not activated yet. Use the activation link sent to your email.");
        }
        if (u.getStatus() == UserStatus.INACTIVE) {
            throw ApiException.forbidden("Account is deactivated. Contact the administrator.");
        }
        return issueTokens(u);
    }

    /** noRollbackFor: revoking every session on token reuse must persist even though we answer 401. */
    @Transactional(noRollbackFor = ApiException.class)
    public LoginResponse refresh(Requests.Refresh req) {
        RefreshToken t = refreshTokens.findByTokenHash(JwtService.sha256(req.refreshToken()))
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (t.isRevoked()) {
            // Reuse of a rotated token: assume theft and kill every session of this user.
            refreshTokens.revokeAllForUser(t.getUser().getId());
            throw ApiException.unauthorized("Refresh token was already used; please log in again");
        }
        if (t.getExpiresAt().isBefore(clock.instant())) {
            throw ApiException.unauthorized("Refresh token expired; please log in again");
        }
        if (!t.getUser().isActive()) {
            throw ApiException.forbidden("Account is deactivated");
        }
        t.setRevoked(true); // rotation
        return issueTokens(t.getUser());
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) return;
        refreshTokens.findByTokenHash(JwtService.sha256(refreshToken)).ifPresent(t -> t.setRevoked(true));
    }

    @Transactional(readOnly = true)
    public Me me(Long userId) {
        return toMe(users.findById(userId).orElseThrow(() -> ApiException.notFound("User")));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> validateInvite(String token) {
        User u = findByInvite(token);
        return Map.of("valid", true, "name", u.getName(), "email", u.getEmail(),
                "role", u.getRole().getDisplayName(),
                "department", u.getDepartment() == null ? "" : u.getDepartment().getName());
    }

    @Transactional
    public LoginResponse completeInvite(Requests.CompleteInvite req) {
        User u = findByInvite(req.token());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setStatus(UserStatus.ACTIVE);
        u.setInviteTokenHash(null);
        u.setInviteExpiresAt(null);
        audit.log("ACCOUNT_ACTIVATED", "User", u.getId(), deptId(u), u.getEmail());
        return issueTokens(u);
    }

    @Transactional
    public void changePassword(Long userId, Requests.ChangePassword req) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (!encoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "currentPassword", "Current password is incorrect");
        }
        if (encoder.matches(req.newPassword(), u.getPasswordHash())) {
            throw ApiException.field(HttpStatus.BAD_REQUEST, "newPassword", "New password must differ from the current one");
        }
        u.setPasswordHash(encoder.encode(req.newPassword()));
        refreshTokens.revokeAllForUser(u.getId());
        audit.log("PASSWORD_CHANGED", "User", u.getId(), deptId(u), null);
    }

    private User findByInvite(String token) {
        if (token == null || token.isBlank()) throw ApiException.badRequest("Verification token is required");
        User u = users.findByInviteTokenHash(JwtService.sha256(token))
                .orElseThrow(() -> ApiException.badRequest("Invalid or already used activation link"));
        if (u.getInviteExpiresAt() == null || u.getInviteExpiresAt().isBefore(clock.instant())) {
            throw ApiException.badRequest("Activation link has expired. Ask the administrator to resend it.");
        }
        return u;
    }

    private LoginResponse issueTokens(User u) {
        String raw = JwtService.randomToken();
        RefreshToken t = new RefreshToken();
        t.setUser(u);
        t.setTokenHash(JwtService.sha256(raw));
        t.setExpiresAt(clock.instant().plus(refreshTtl));
        refreshTokens.save(t);
        return new LoginResponse(jwt.issueAccessToken(u.getId(), u.getRole().getName()), raw, jwt.accessTtlSeconds(), toMe(u));
    }

    private Me toMe(User u) {
        Student self = students.findByUserId(u.getId()).orElse(null);
        List<Ref> children = students.findByParentId(u.getId()).stream()
                .map(s -> new Ref(s.getId(), s.getUser().getName() + " (" + s.getClassSection().getCode() + ")")).toList();
        Long classId = self != null ? self.getClassSection().getId()
                : children.isEmpty() ? null : students.findById(children.getFirst().id()).map(s -> s.getClassSection().getId()).orElse(null);
        return new Me(u.getId(), u.getName(), u.getEmail(), u.getRole().getName(), u.getRole().getDisplayName(),
                u.getRole().getScope().name(), deptId(u), u.getDepartment() == null ? null : u.getDepartment().getName(),
                u.getRole().getPermissions().stream().map(Permission::getCode).sorted().toList(),
                self == null ? null : self.getId(), classId, children);
    }

    private static Long deptId(User u) {
        return u.getDepartment() == null ? null : u.getDepartment().getId();
    }

}
