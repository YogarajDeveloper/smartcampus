package com.smartcampus.backend.controller;

import com.smartcampus.backend.dto.Requests;
import com.smartcampus.backend.dto.Views.*;
import com.smartcampus.backend.service.CurriculumService;
import com.smartcampus.backend.service.SetupService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** College, academic years, departments, slots, classes, subjects and faculty mapping. */
@RestController
@RequestMapping("/api")
public class SetupController {
    private final SetupService setup;
    private final CurriculumService curriculum;

    public SetupController(SetupService setup, CurriculumService curriculum) {
        this.setup = setup;
        this.curriculum = curriculum;
    }

    @GetMapping("/college")
    public CollegeView college() { return setup.college(); }

    @PutMapping("/college")
    public CollegeView saveCollege(@Valid @RequestBody Requests.College req) { return setup.saveCollege(req); }

    @GetMapping("/academic-years")
    public List<AcademicYearView> years() { return setup.academicYears(); }

    @PostMapping("/academic-years")
    @ResponseStatus(HttpStatus.CREATED)
    public AcademicYearView createYear(@Valid @RequestBody Requests.AcademicYear req) { return setup.createAcademicYear(req); }

    @PutMapping("/academic-years/{id}")
    public AcademicYearView updateYear(@PathVariable Long id, @Valid @RequestBody Requests.AcademicYear req) { return setup.updateAcademicYear(id, req); }

    @PostMapping("/academic-years/{id}/set-current")
    public AcademicYearView setCurrent(@PathVariable Long id) { return setup.setCurrent(id); }

    @GetMapping("/departments")
    public List<DepartmentView> departments() { return setup.departments(); }

    @PostMapping("/departments")
    @ResponseStatus(HttpStatus.CREATED)
    public DepartmentView createDept(@Valid @RequestBody Requests.Department req) { return setup.createDepartment(req); }

    @PutMapping("/departments/{id}")
    public DepartmentView updateDept(@PathVariable Long id, @Valid @RequestBody Requests.Department req) { return setup.updateDepartment(id, req); }

    @DeleteMapping("/departments/{id}")
    public ResponseEntity<Void> deleteDept(@PathVariable Long id) { setup.deleteDepartment(id); return ResponseEntity.noContent().build(); }

    @PutMapping("/departments/{id}/hod")
    public DepartmentView assignHod(@PathVariable Long id, @Valid @RequestBody Requests.AssignHod req) { return setup.assignHod(id, req.userId()); }

    @GetMapping("/slots")
    public List<SlotView> slots() { return setup.slots(); }

    @PostMapping("/slots")
    @ResponseStatus(HttpStatus.CREATED)
    public SlotView createSlot(@Valid @RequestBody Requests.Slot req) { return setup.saveSlot(null, req); }

    @PutMapping("/slots/{id}")
    public SlotView updateSlot(@PathVariable Long id, @Valid @RequestBody Requests.Slot req) { return setup.saveSlot(id, req); }

    @DeleteMapping("/slots/{id}")
    public ResponseEntity<Void> deleteSlot(@PathVariable Long id) { setup.deleteSlot(id); return ResponseEntity.noContent().build(); }

    @GetMapping("/classes")
    public List<ClassView> classes(@RequestParam(required = false) Long departmentId) { return curriculum.classes(departmentId); }

    @PostMapping("/classes")
    @ResponseStatus(HttpStatus.CREATED)
    public ClassView createClass(@Valid @RequestBody Requests.ClassSection req) { return curriculum.saveClass(null, req); }

    @PutMapping("/classes/{id}")
    public ClassView updateClass(@PathVariable Long id, @Valid @RequestBody Requests.ClassSection req) { return curriculum.saveClass(id, req); }

    @DeleteMapping("/classes/{id}")
    public ResponseEntity<Void> deleteClass(@PathVariable Long id) { curriculum.deleteClass(id); return ResponseEntity.noContent().build(); }

    @GetMapping("/subjects")
    public List<SubjectView> subjects(@RequestParam(required = false) Long departmentId, @RequestParam(required = false) Integer semester) {
        return curriculum.subjects(departmentId, semester);
    }

    @PostMapping("/subjects")
    @ResponseStatus(HttpStatus.CREATED)
    public SubjectView createSubject(@Valid @RequestBody Requests.Subject req) { return curriculum.saveSubject(null, req); }

    @PutMapping("/subjects/{id}")
    public SubjectView updateSubject(@PathVariable Long id, @Valid @RequestBody Requests.Subject req) { return curriculum.saveSubject(id, req); }

    @DeleteMapping("/subjects/{id}")
    public ResponseEntity<Void> deleteSubject(@PathVariable Long id) { curriculum.deleteSubject(id); return ResponseEntity.noContent().build(); }

    @GetMapping("/faculty-subjects")
    public List<FacultySubjectView> mappings(@RequestParam(required = false) Long classId, @RequestParam(required = false) Long facultyId,
                                             @RequestParam(required = false) Long departmentId) {
        return curriculum.mappings(classId, facultyId, departmentId);
    }

    @PostMapping("/faculty-subjects")
    @ResponseStatus(HttpStatus.CREATED)
    public FacultySubjectView assign(@Valid @RequestBody Requests.FacultySubject req) { return curriculum.assign(req); }

    @DeleteMapping("/faculty-subjects/{id}")
    public ResponseEntity<Void> unassign(@PathVariable Long id) { curriculum.unassign(id); return ResponseEntity.noContent().build(); }
}
