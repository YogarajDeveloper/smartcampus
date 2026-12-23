package com.smartcampus.backend.controller;

import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.LoginResponse;
import com.smartcampus.backend.dto.Views.Me;
import com.smartcampus.backend.security.AuthContext;
import com.smartcampus.backend.service.AuthService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody Requests.Login req) {
        return auth.login(req);
    }

    @PostMapping("/refresh")
    public LoginResponse refresh(@Valid @RequestBody Requests.Refresh req) {
        return auth.refresh(req);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestBody(required = false) Map<String, String> body) {
        auth.logout(body == null ? null : body.get("refreshToken"));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public Me me() {
        return auth.me(AuthContext.current().id());
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody Requests.ChangePassword req) {
        auth.changePassword(AuthContext.current().id(), req);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/invite/validate")
    public Map<String, Object> validateInvite(@RequestParam String token) {
        return auth.validateInvite(token);
    }

    @PostMapping("/invite/complete")
    public LoginResponse completeInvite(@Valid @RequestBody Requests.CompleteInvite req) {
        return auth.completeInvite(req);
    }
}
