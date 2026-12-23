package com.smartcampus.backend.controller;

import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.EntryView;
import com.smartcampus.backend.dto.Views.Period;
import com.smartcampus.backend.dto.Views.SubstitutionView;
import com.smartcampus.backend.dto.Views.TimetableView;
import com.smartcampus.backend.service.TimetableService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class TimetableController {
    private final TimetableService timetables;

    public TimetableController(TimetableService timetables) {
        this.timetables = timetables;
    }

    @GetMapping("/timetables")
    public List<TimetableView> list(@RequestParam(required = false) Long departmentId, @RequestParam(required = false) String status) {
        return timetables.list(departmentId, status);
    }

    @PostMapping("/timetables")
    @ResponseStatus(HttpStatus.CREATED)
    public TimetableView create(@Valid @RequestBody Requests.CreateTimetable req) { return timetables.create(req); }

    @GetMapping("/timetables/{id}")
    public TimetableView get(@PathVariable Long id) { return timetables.get(id); }

    @PutMapping("/timetables/{id}/entries")
    public TimetableView save(@PathVariable Long id, @Valid @RequestBody Requests.SaveEntries req) { return timetables.saveEntries(id, req); }

    @PostMapping("/timetables/{id}/submit")
    public TimetableView submit(@PathVariable Long id) { return timetables.submit(id); }

    @PostMapping("/timetables/{id}/approve")
    public TimetableView approve(@PathVariable Long id, @Valid @RequestBody(required = false) Requests.Review req) {
        return timetables.approve(id, req == null ? null : req.remarks());
    }

    @PostMapping("/timetables/{id}/reject")
    public TimetableView reject(@PathVariable Long id, @Valid @RequestBody(required = false) Requests.Review req) {
        return timetables.reject(id, req == null ? null : req.remarks());
    }

    @PostMapping("/timetables/{id}/reopen")
    public TimetableView reopen(@PathVariable Long id) { return timetables.reopen(id); }

    @GetMapping("/timetables/me/day")
    public List<Period> myDay(@RequestParam(required = false) LocalDate date) { return timetables.myDay(date); }

    @GetMapping("/timetables/me/week")
    public List<EntryView> myWeek() { return timetables.myWeek(); }

    @GetMapping("/substitutions")
    public List<SubstitutionView> substitutions(@RequestParam(required = false) LocalDate date) { return timetables.listSubstitutions(date); }

    @PostMapping("/substitutions")
    @ResponseStatus(HttpStatus.CREATED)
    public SubstitutionView substitute(@Valid @RequestBody Requests.SubstitutionInput req) { return timetables.assignSubstitute(req); }

    @DeleteMapping("/substitutions/{id}")
    public ResponseEntity<Void> removeSubstitution(@PathVariable Long id) { timetables.removeSubstitution(id); return ResponseEntity.noContent().build(); }
}
