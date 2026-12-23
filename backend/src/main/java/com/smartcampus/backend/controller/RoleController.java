package com.smartcampus.backend.controller;

import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.PermissionView;
import com.smartcampus.backend.dto.Views.RoleView;
import com.smartcampus.backend.service.RoleService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class RoleController {
    private final RoleService roles;

    public RoleController(RoleService roles) {
        this.roles = roles;
    }

    @GetMapping("/roles")
    public List<RoleView> list() {
        return roles.list();
    }

    @GetMapping("/permissions")
    public List<PermissionView> permissions() {
        return roles.permissions();
    }

    @PutMapping("/roles/{id}/permissions")
    public RoleView update(@PathVariable Long id, @Valid @RequestBody Requests.RolePermissions req) {
        return roles.updatePermissions(id, req.codes());
    }
}
