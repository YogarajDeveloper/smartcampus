package com.smartcampus.backend.security;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Permission codes. Code checks permissions, never role names.
 * Which role gets which permission is data (role_permissions), seeded by DataSeeder
 * and editable by the Super Admin.
 */
public final class Perm {
    private Perm() {}

    public static final String COLLEGE_MANAGE = "college.manage";
    public static final String ACADEMIC_YEAR_MANAGE = "academic_year.manage";
    public static final String DEPARTMENT_MANAGE = "department.manage";
    public static final String DEPARTMENT_VIEW = "department.view";
    public static final String HOD_ASSIGN = "hod.assign";
    public static final String CLASS_MANAGE = "class.manage";
    public static final String SUBJECT_MANAGE = "subject.manage";
    public static final String SLOT_MANAGE = "slot.manage";
    public static final String FACULTY_SUBJECT_MANAGE = "faculty_subject.manage";

    public static final String USER_VIEW = "user.view";
    public static final String USER_UPDATE = "user.update";
    public static final String USER_IMPORT = "user.import";
    public static final String USER_RESET_PASSWORD = "user.reset_password";
    /** Per-role creation right: user.create:HOD, user.create:STUDENT ... */
    public static final String USER_CREATE_PREFIX = "user.create:";

    public static final String ROLE_VIEW = "role.view";
    public static final String ROLE_MANAGE = "role.manage";

    public static final String TIMETABLE_VIEW = "timetable.view";
    public static final String TIMETABLE_EDIT = "timetable.edit";
    public static final String TIMETABLE_SUBMIT = "timetable.submit";
    public static final String TIMETABLE_APPROVE = "timetable.approve";
    public static final String TIMETABLE_VIEW_OWN = "timetable.view_own";
    public static final String SUBSTITUTION_MANAGE = "substitution.manage";

    public static final String ATTENDANCE_MARK = "attendance.mark";
    public static final String ATTENDANCE_EDIT_LOCKED = "attendance.edit_locked";
    public static final String ATTENDANCE_VIEW_REPORT = "attendance.view_report";
    public static final String ATTENDANCE_VIEW_OWN = "attendance.view_own";

    public static final String LEAVE_APPLY = "leave.apply";
    public static final String LEAVE_APPROVE = "leave.approve";

    public static final String DASHBOARD_COLLEGE = "dashboard.view_college";
    public static final String DASHBOARD_DEPARTMENT = "dashboard.view_department";
    public static final String AUDIT_VIEW = "audit.view";

    public static String createUser(String roleName) {
        return USER_CREATE_PREFIX + roleName;
    }

    /** Full catalogue: code -> description. */
    public static Map<String, String> catalogue() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put(COLLEGE_MANAGE, "Edit college profile");
        m.put(ACADEMIC_YEAR_MANAGE, "Create academic years and set the current one");
        m.put(DEPARTMENT_MANAGE, "Create, edit and delete departments");
        m.put(DEPARTMENT_VIEW, "View departments");
        m.put(HOD_ASSIGN, "Assign the HOD of a department");
        m.put(CLASS_MANAGE, "Manage classes (year/section/semester)");
        m.put(SUBJECT_MANAGE, "Manage subjects");
        m.put(SLOT_MANAGE, "Manage period slots");
        m.put(FACULTY_SUBJECT_MANAGE, "Map faculty to subject and class");
        m.put(USER_VIEW, "View users");
        m.put(USER_UPDATE, "Edit, activate and deactivate users");
        m.put(USER_IMPORT, "Bulk import users from CSV");
        m.put(USER_RESET_PASSWORD, "Reset another user's password");
        for (String r : new String[]{"PRINCIPAL", "ADMIN", "HOD", "FACULTY", "STUDENT", "PARENT"}) {
            m.put(createUser(r), "Create " + r + " accounts");
        }
        m.put(ROLE_VIEW, "View roles and permissions");
        m.put(ROLE_MANAGE, "Change role permissions");
        m.put(TIMETABLE_VIEW, "View timetables of a department/college");
        m.put(TIMETABLE_EDIT, "Build and edit timetables");
        m.put(TIMETABLE_SUBMIT, "Submit a timetable for approval");
        m.put(TIMETABLE_APPROVE, "Approve or reject timetables");
        m.put(TIMETABLE_VIEW_OWN, "View own timetable");
        m.put(SUBSTITUTION_MANAGE, "Assign substitute faculty");
        m.put(ATTENDANCE_MARK, "Mark attendance");
        m.put(ATTENDANCE_EDIT_LOCKED, "Edit attendance after it is locked");
        m.put(ATTENDANCE_VIEW_REPORT, "View attendance reports");
        m.put(ATTENDANCE_VIEW_OWN, "View own (or child's) attendance");
        m.put(LEAVE_APPLY, "Apply for leave / OD");
        m.put(LEAVE_APPROVE, "Approve or reject leave / OD");
        m.put(DASHBOARD_COLLEGE, "College-wide dashboard");
        m.put(DASHBOARD_DEPARTMENT, "Department dashboard");
        m.put(AUDIT_VIEW, "View audit logs");
        return m;
    }
}
