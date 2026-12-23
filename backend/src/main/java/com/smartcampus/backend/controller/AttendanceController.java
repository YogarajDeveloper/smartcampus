package com.smartcampus.backend.controller;

import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.AttendanceSummary;
import com.smartcampus.backend.dto.Views.LeaveView;
import com.smartcampus.backend.dto.Views.Roster;
import com.smartcampus.backend.dto.Views.SessionView;
import com.smartcampus.backend.service.AttendanceService;
import com.smartcampus.backend.service.LeaveService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class AttendanceController {
    private final AttendanceService attendance;
    private final LeaveService leaves;

    public AttendanceController(AttendanceService attendance, LeaveService leaves) {
        this.attendance = attendance;
        this.leaves = leaves;
    }

    @GetMapping("/attendance/roster")
    public Roster roster(@RequestParam Long entryId, @RequestParam LocalDate date) { return attendance.roster(entryId, date); }

    @PostMapping("/attendance/mark")
    public SessionView mark(@Valid @RequestBody Requests.MarkAttendance req) { return attendance.mark(req); }

    @PostMapping("/attendance/sessions/{id}/lock")
    public SessionView lock(@PathVariable Long id) { return attendance.lock(id); }

    @GetMapping("/attendance/sessions")
    public List<SessionView> sessions(@RequestParam Long classId, @RequestParam(required = false) LocalDate date) {
        return attendance.sessions(classId, date);
    }

    @GetMapping("/attendance/me")
    public List<AttendanceSummary> mine() { return attendance.mine(); }

    @GetMapping("/attendance/students/{id}")
    public AttendanceSummary student(@PathVariable Long id, @RequestParam(required = false) LocalDate from,
                                     @RequestParam(required = false) LocalDate to) {
        return attendance.studentSummary(id, from, to);
    }

    @GetMapping("/leaves")
    public List<LeaveView> leaves(@RequestParam(required = false) String status) { return leaves.list(status); }

    @PostMapping("/leaves")
    @ResponseStatus(HttpStatus.CREATED)
    public LeaveView apply(@Valid @RequestBody Requests.LeaveApply req) { return leaves.apply(req); }

    @PostMapping("/leaves/{id}/approve")
    public LeaveView approve(@PathVariable Long id, @Valid @RequestBody(required = false) Requests.LeaveDecision req) {
        return leaves.decide(id, true, req == null ? null : req.remarks());
    }

    @PostMapping("/leaves/{id}/reject")
    public LeaveView reject(@PathVariable Long id, @Valid @RequestBody(required = false) Requests.LeaveDecision req) {
        return leaves.decide(id, false, req == null ? null : req.remarks());
    }
}
