package com.smartcampus.backend.controller;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.ImportResult;
import com.smartcampus.backend.dto.Views.RoleView;
import com.smartcampus.backend.dto.Views.StudentView;
import com.smartcampus.backend.dto.Views.UserView;
import com.smartcampus.backend.service.UserService;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class UserController {
    private final UserService users;

    public UserController(UserService users) {
        this.users = users;
    }

    @GetMapping("/users")
    public List<UserView> list(@RequestParam(required = false) String role, @RequestParam(required = false) Long departmentId,
                               @RequestParam(required = false) String q, @RequestParam(required = false) String status) {
        return users.list(role, departmentId, q, status);
    }

    @GetMapping("/users/creatable-roles")
    public List<RoleView> creatableRoles() {
        return users.creatableRoles();
    }

    @GetMapping("/users/{id}")
    public UserView get(@PathVariable Long id) {
        return users.get(id);
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public UserView create(@Valid @RequestBody Requests.CreateUser req) {
        return users.create(req);
    }

    @PutMapping("/users/{id}")
    public UserView update(@PathVariable Long id, @Valid @RequestBody Requests.UpdateUser req) {
        return users.update(id, req);
    }

    @PatchMapping("/users/{id}/status")
    public UserView status(@PathVariable Long id, @Valid @RequestBody Requests.SetStatus req) {
        return users.setStatus(id, req.active());
    }

    @PostMapping("/users/{id}/reset-password")
    public Map<String, String> resetPassword(@PathVariable Long id, @Valid @RequestBody(required = false) Requests.ResetPassword req) {
        return users.resetPassword(id, req);
    }

    @PostMapping("/users/{id}/resend-invite")
    public UserView resendInvite(@PathVariable Long id) {
        return users.resendInvite(id);
    }

    @PostMapping(value = "/users/import", consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    public ImportResult importCsv(@RequestParam String role, @RequestParam(required = false) Long classId,
                                  @RequestParam(required = false) Long departmentId, @RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) throw ApiException.badRequest("Upload a non-empty CSV file");
        if (file.getSize() > 2 * 1024 * 1024) throw ApiException.badRequest("CSV file must be at most 2 MB");
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        if (!name.endsWith(".csv")) throw ApiException.badRequest("Only .csv files are accepted");
        return users.importCsv(role, classId, departmentId, file.getInputStream());
    }

    @GetMapping("/students")
    public List<StudentView> students(@RequestParam(required = false) Long classId, @RequestParam(required = false) Long departmentId) {
        return users.listStudents(classId, departmentId);
    }
}
