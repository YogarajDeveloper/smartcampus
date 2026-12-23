package com.smartcampus.backend.dto;

import com.smartcampus.backend.model.Enums.AttendanceStatus;
import com.smartcampus.backend.model.Enums.LeaveType;
import com.smartcampus.backend.model.Enums.SubjectType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

/** All inbound request bodies with their field-level validation rules. */
public final class Requests {
    private Requests() {}

    public static final String STRONG_PASSWORD = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,64}$";
    public static final String STRONG_PASSWORD_MSG =
            "Password must be 8-64 characters with at least one uppercase letter, one lowercase letter and one digit";
    public static final String PHONE = "^$|^[+0-9\\-\\s()]{7,20}$";

    // ---------- Auth ----------
    public record Login(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address") String email,
            @NotBlank(message = "Password is required") String password) {}

    public record Refresh(@NotBlank(message = "Refresh token is required") String refreshToken) {}

    public record CompleteInvite(
            @NotBlank(message = "Verification token is required") String token,
            @NotBlank(message = "Password is required") @Pattern(regexp = STRONG_PASSWORD, message = STRONG_PASSWORD_MSG) String password) {}

    public record ChangePassword(
            @NotBlank(message = "Current password is required") String currentPassword,
            @NotBlank(message = "New password is required") @Pattern(regexp = STRONG_PASSWORD, message = STRONG_PASSWORD_MSG) String newPassword) {}

    // ---------- Users ----------
    /**
     * Create any kind of user. Profile fields are validated per role in UserService:
     * STUDENT needs rollNo/regNo/classId/admissionYear; HOD/FACULTY need departmentId/employeeId;
     * PARENT needs studentId. Omit password to send an activation (invite) link instead.
     */
    public record CreateUser(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100, message = "Full name must be between 2 and 100 characters")
            @Pattern(regexp = "^[\\p{L} .'-]+$", message = "Name may only contain letters, spaces, dots, apostrophes and hyphens") String name,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address") @Size(max = 120, message = "Email must be at most 120 characters") String email,
            @Pattern(regexp = PHONE, message = "Phone number must be 7 to 20 valid characters") String phone,
            @Pattern(regexp = "^$|" + STRONG_PASSWORD, message = STRONG_PASSWORD_MSG) String password,
            @NotBlank(message = "Role is required") String role,
            Long departmentId,
            @Size(max = 30, message = "Employee ID must be at most 30 characters") @Pattern(regexp = "^$|^[A-Za-z0-9-]+$", message = "Employee ID may only contain letters, digits and hyphens") String employeeId,
            @Size(max = 60, message = "Designation must be at most 60 characters") String designation,
            LocalDate joiningDate,
            @Size(max = 20, message = "Roll number must be at most 20 characters") @Pattern(regexp = "^$|^[A-Za-z0-9-]+$", message = "Roll number may only contain letters, digits and hyphens") String rollNo,
            @Size(max = 30, message = "Register number must be at most 30 characters") @Pattern(regexp = "^$|^[A-Za-z0-9-]+$", message = "Register number may only contain letters, digits and hyphens") String regNo,
            Long classId,
            @Min(value = 2000, message = "Admission year must be 2000 or later") @Max(value = 2100, message = "Admission year is not valid") Integer admissionYear,
            Long studentId) {

        @AssertTrue(message = "Joining date cannot be in the future")
        public boolean isJoiningDateValid() {
            return joiningDate == null || !joiningDate.isAfter(LocalDate.now().plusDays(1));
        }
    }

    public record UpdateUser(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100, message = "Full name must be between 2 and 100 characters") String name,
            @Pattern(regexp = PHONE, message = "Phone number must be 7 to 20 valid characters") String phone,
            @Size(max = 60, message = "Designation must be at most 60 characters") String designation) {}

    public record SetStatus(@NotNull(message = "active is required") Boolean active) {}

    public record ResetPassword(@Pattern(regexp = "^$|" + STRONG_PASSWORD, message = STRONG_PASSWORD_MSG) String newPassword) {}

    public record RolePermissions(@NotNull(message = "Permission codes are required") Set<@NotBlank String> codes) {}

    // ---------- Setup ----------
    public record College(
            @NotBlank(message = "College name is required") @Size(max = 150, message = "College name must be at most 150 characters") String name,
            @NotBlank(message = "College code is required") @Pattern(regexp = "^[A-Z0-9]{2,20}$", message = "College code must be 2-20 uppercase letters/digits") String code,
            @Size(max = 300, message = "Address must be at most 300 characters") String address,
            @Pattern(regexp = PHONE, message = "Phone number must be 7 to 20 valid characters") String phone,
            @Email(message = "Enter a valid email address") String email) {}

    public record AcademicYear(
            @NotBlank(message = "Label is required") @Pattern(regexp = "^\\d{4}-\\d{2}$", message = "Label must look like 2025-26") String label,
            @NotNull(message = "Start date is required") LocalDate startDate,
            @NotNull(message = "End date is required") LocalDate endDate,
            Boolean current) {

        public boolean isCurrentYear() {
            return Boolean.TRUE.equals(current);
        }

        @AssertTrue(message = "End date must be after start date")
        public boolean isRangeValid() {
            return startDate == null || endDate == null || endDate.isAfter(startDate);
        }

        @AssertTrue(message = "Label years must be consecutive (e.g. 2025-26)")
        public boolean isLabelConsistent() {
            if (label == null || !label.matches("^\\d{4}-\\d{2}$")) return true;
            int first = Integer.parseInt(label.substring(0, 4));
            int second = Integer.parseInt(label.substring(5));
            return (first + 1) % 100 == second;
        }
    }

    public record Department(
            @NotBlank(message = "Department name is required") @Size(min = 2, max = 100, message = "Department name must be between 2 and 100 characters") String name,
            @NotBlank(message = "Department code is required") @Pattern(regexp = "^[A-Z]{2,10}$", message = "Department code must be 2-10 uppercase letters") String code) {}

    public record AssignHod(@NotNull(message = "userId is required") Long userId) {}

    public record ClassSection(
            @NotNull(message = "Department is required") Long departmentId,
            @NotNull(message = "Year is required") @Min(value = 1, message = "Year must be between 1 and 4") @Max(value = 4, message = "Year must be between 1 and 4") Integer year,
            @NotBlank(message = "Section is required") @Pattern(regexp = "^[A-Z]$", message = "Section must be a single uppercase letter") String section,
            @NotNull(message = "Semester is required") @Min(value = 1, message = "Semester must be between 1 and 8") @Max(value = 8, message = "Semester must be between 1 and 8") Integer semester) {

        @AssertTrue(message = "Semester must belong to the year (year N has semesters 2N-1 and 2N)")
        public boolean isSemesterInYear() {
            return year == null || semester == null || semester == 2 * year - 1 || semester == 2 * year;
        }
    }

    public record Subject(
            @NotNull(message = "Department is required") Long departmentId,
            @NotNull(message = "Semester is required") @Min(value = 1, message = "Semester must be between 1 and 8") @Max(value = 8, message = "Semester must be between 1 and 8") Integer semester,
            @NotBlank(message = "Subject name is required") @Size(min = 2, max = 100, message = "Subject name must be between 2 and 100 characters") String name,
            @NotBlank(message = "Subject code is required") @Pattern(regexp = "^[A-Z]{2,5}\\d{3,4}[A-Z]?$", message = "Subject code must look like CS301 or CS301L") String code,
            @NotNull(message = "Credits are required") @Min(value = 1, message = "Credits must be between 1 and 6") @Max(value = 6, message = "Credits must be between 1 and 6") Integer credits,
            @NotNull(message = "Type is required (THEORY or LAB)") SubjectType type) {}

    public record Slot(
            @NotNull(message = "Slot number is required") @Min(value = 1, message = "Slot number must be between 1 and 12") @Max(value = 12, message = "Slot number must be between 1 and 12") Integer slotNo,
            @NotNull(message = "Start time is required") LocalTime startTime,
            @NotNull(message = "End time is required") LocalTime endTime) {

        @AssertTrue(message = "End time must be after start time")
        public boolean isTimeValid() {
            return startTime == null || endTime == null || endTime.isAfter(startTime);
        }
    }

    public record FacultySubject(
            @NotNull(message = "Faculty is required") Long facultyId,
            @NotNull(message = "Subject is required") Long subjectId,
            @NotNull(message = "Class is required") Long classId) {}

    // ---------- Timetable ----------
    public record CreateTimetable(@NotNull(message = "Class is required") Long classId, Long academicYearId) {}

    public record EntryInput(
            @NotNull(message = "Day is required") DayOfWeek day,
            @NotNull(message = "Slot is required") Long slotId,
            @NotNull(message = "Subject is required") Long subjectId,
            @NotNull(message = "Faculty is required") Long facultyId,
            @NotBlank(message = "Room is required") @Size(max = 30, message = "Room must be at most 30 characters") String room) {

        @AssertTrue(message = "Timetable days are Monday to Saturday")
        public boolean isWorkingDay() {
            return day != DayOfWeek.SUNDAY;
        }
    }

    public record SaveEntries(@NotNull(message = "entries is required") @Size(max = 72, message = "At most 72 entries (6 days x 12 slots)") List<@Valid EntryInput> entries) {}

    public record Review(@Size(max = 500, message = "Remarks must be at most 500 characters") String remarks) {}

    public record SubstitutionInput(
            @NotNull(message = "Timetable entry is required") Long entryId,
            @NotNull(message = "Date is required") LocalDate date,
            @NotNull(message = "Substitute faculty is required") Long substituteId,
            @Size(max = 300, message = "Reason must be at most 300 characters") String reason) {}

    // ---------- Attendance ----------
    public record RecordInput(
            @NotNull(message = "studentId is required") Long studentId,
            @NotNull(message = "status is required (PRESENT, ABSENT, LATE, OD)") AttendanceStatus status) {}

    /** Students not listed default to PRESENT (or OD/ABSENT if they have approved OD/leave). */
    public record MarkAttendance(
            @NotNull(message = "Timetable entry is required") Long entryId,
            @NotNull(message = "Date is required") LocalDate date,
            @NotNull(message = "records is required (may be empty)") List<@Valid RecordInput> records) {}

    public record LeaveApply(
            @NotNull(message = "Type is required (LEAVE or OD)") LeaveType type,
            @NotNull(message = "From date is required") LocalDate fromDate,
            @NotNull(message = "To date is required") LocalDate toDate,
            @NotBlank(message = "Reason is required") @Size(min = 5, max = 500, message = "Reason must be between 5 and 500 characters") String reason) {

        @AssertTrue(message = "To date must be on or after from date")
        public boolean isRangeValid() {
            return fromDate == null || toDate == null || !toDate.isBefore(fromDate);
        }

        @AssertTrue(message = "A single request can cover at most 30 days")
        public boolean isSpanValid() {
            return fromDate == null || toDate == null || toDate.toEpochDay() - fromDate.toEpochDay() < 30;
        }
    }

    public record LeaveDecision(@Size(max = 300, message = "Remarks must be at most 300 characters") String remarks) {}

    public static <T> List<T> nonNull(List<T> list) {
        return list == null ? List.of() : list;
    }
}
