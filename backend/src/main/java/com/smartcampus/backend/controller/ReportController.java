package com.smartcampus.backend.controller;

import com.smartcampus.backend.common.ApiException;
import com.smartcampus.backend.dto.Views.ReportTable;
import com.smartcampus.backend.service.ExportService;
import com.smartcampus.backend.service.ReportService;
import java.time.LocalDate;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final ReportService reports;
    private final ExportService export;

    public ReportController(ReportService reports, ExportService export) {
        this.reports = reports;
        this.export = export;
    }

    /** type = student|subject|class|department|college; format = json|xlsx|pdf */
    @GetMapping("/attendance")
    public ResponseEntity<?> attendance(@RequestParam String type, @RequestParam(required = false) Long id,
                                        @RequestParam(required = false) Long subjectId,
                                        @RequestParam(required = false) LocalDate from, @RequestParam(required = false) LocalDate to,
                                        @RequestParam(defaultValue = "json") String format) {
        ReportTable t = reports.build(type, id, subjectId, from, to);
        String base = "attendance-" + type.toLowerCase() + (id == null ? "" : "-" + id);
        return switch (format.toLowerCase()) {
            case "json" -> ResponseEntity.ok(t);
            case "xlsx" -> file(export.toXlsx(t), base + ".xlsx",
                    MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
            case "pdf" -> file(export.toPdf(t), base + ".pdf", MediaType.APPLICATION_PDF);
            default -> throw ApiException.badRequest("format must be json, xlsx or pdf");
        };
    }

    private static ResponseEntity<byte[]> file(byte[] body, String name, MediaType type) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(name).build().toString())
                .contentType(type)
                .body(body);
    }
}
