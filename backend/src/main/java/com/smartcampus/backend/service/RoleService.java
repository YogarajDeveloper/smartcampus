package com.smartcampus.backend.service;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Views.PermissionView;
import com.smartcampus.backend.dto.Views.RoleView;
import com.smartcampus.backend.model.Permission;
import com.smartcampus.backend.model.Role;
import com.smartcampus.backend.repo.PermissionRepository;
import com.smartcampus.backend.repo.RoleRepository;
import com.smartcampus.backend.repo.UserRepository;
import com.smartcampus.backend.security.AccessService;
import com.smartcampus.backend.security.Perm;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Data-driven RBAC: roles -> permissions is editable at runtime by the Super Admin. */
@Service
public class RoleService {
    private final RoleRepository roles;
    private final PermissionRepository permissions;
    private final UserRepository users;
    private final AccessService access;
    private final AuditService audit;

    public RoleService(RoleRepository roles, PermissionRepository permissions, UserRepository users,
                       AccessService access, AuditService audit) {
        this.roles = roles;
        this.permissions = permissions;
        this.users = users;
        this.access = access;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<RoleView> list() {
        access.require(Perm.ROLE_VIEW);
        return roles.findAll().stream().sorted(Comparator.comparing(Role::getId)).map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<PermissionView> permissions() {
        access.require(Perm.ROLE_VIEW);
        return permissions.findAll().stream().sorted(Comparator.comparing(Permission::getId))
                .map(p -> new PermissionView(p.getCode(), p.getDescription())).toList();
    }

    @Transactional
    public RoleView updatePermissions(Long roleId, Set<String> codes) {
        access.requireGlobal(Perm.ROLE_MANAGE);
        Role role = roles.findById(roleId).orElseThrow(() -> ApiException.notFound("Role"));
        if (UserService.SUPER_ADMIN.equals(role.getName())) {
            throw ApiException.badRequest("Super Admin always has every permission and cannot be edited");
        }
        List<Permission> found = permissions.findByCodeIn(codes);
        Set<String> foundCodes = found.stream().map(Permission::getCode).collect(Collectors.toSet());
        List<String> unknown = codes.stream().filter(c -> !foundCodes.contains(c)).sorted().toList();
        if (!unknown.isEmpty()) throw ApiException.badRequest("Unknown permission code(s): " + String.join(", ", unknown));
        Set<String> before = role.getPermissions().stream().map(Permission::getCode).collect(Collectors.toSet());
        role.setPermissions(new HashSet<>(found));
        Set<String> added = new HashSet<>(foundCodes);
        added.removeAll(before);
        Set<String> removed = new HashSet<>(before);
        removed.removeAll(foundCodes);
        audit.log("ROLE_PERMISSIONS_CHANGED", "Role", role.getId(), null,
                role.getName() + " added=" + added + " removed=" + removed);
        return view(role);
    }

    private RoleView view(Role r) {
        return new RoleView(r.getId(), r.getName(), r.getDisplayName(), r.getScope().name(),
                r.getPermissions().stream().map(Permission::getCode).sorted().toList(),
                users.countByRoleId(r.getId()), !UserService.SUPER_ADMIN.equals(r.getName()));
    }
}
